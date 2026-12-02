import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync,rmSync,symlinkSync,unlinkSync,lstatSync,renameSync,realpathSync,openSync,closeSync} from 'node:fs';
import {join,resolve,parse as parsePath} from 'node:path';
import {tmpdir} from 'node:os';
import childProcess, {spawn,spawnSync} from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createServer } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import vm from 'node:vm';
import {collectPackage,writePackage,encodePackage,decodePackage,validatePackage,sha256,releaseName} from '../lib/package.mjs';
import {installationPaths,maintenancePaths,installPlugin,uninstallPlugin,atomicJson,assertOwnedPath} from '../lib/lifecycle.mjs';
import {runUpdateJob,updateStatus,updateState,startUpdate} from '../lib/update-manager.mjs';
import {serveRuntime,stopRuntimes,waitForRuntime,runtimeRecords} from '../lib/runtime-control.mjs';
import {createPricingStore} from '../lib/pricing.mjs';
import {startNativeIntegration} from '../lib/native-host.mjs';

const original=collectPackage(resolve('.')),stop=async()=>{};
test('发布包排除本地字体验证记录和效果图目录', () => {
  assert.ok(!original.files.some(file => file.path.startsWith('docs/local-font/') || file.path.startsWith('docs/images/')));
});
function variant(version){const copy=structuredClone(original);copy.version=version;for(const file of copy.files){
  let text=Buffer.from(file.data,'base64').toString('utf8');
  if(['package.json','plugin.json','package-lock.json'].includes(file.path)){const value=JSON.parse(text);value.version=version;if(value.packages?.[''])value.packages[''].version=version;text=JSON.stringify(value);}
  if(file.path==='sidecars/inspector/sidecar.json'){const value=JSON.parse(text);value.env.AGY_POWERTOOLS_VERSION=version;text=JSON.stringify(value);}
  if(['lib/native-client.js','lib/native-ui.js'].includes(file.path))text=text.replaceAll(original.version,version);
  const bytes=Buffer.from(text);file.data=bytes.toString('base64');file.sha256=sha256(bytes);
}return validatePackage(copy);}
const older=variant('2.11.0'),newer=variant('2.14.0');
function sandbox(){const root=mkdtempSync(join(tmpdir(),'agy-lifecycle-')),home=join(root,'home'),paths=installationPaths(home);mkdirSync(join(paths.root,'config'),{recursive:true});atomicJson(paths.config,{plugins:{other:{enabled:true}},userSettings:{language:'zh-CN'},sidecars:{'other/tool':{keep:true}}});return{root,home,paths,clean:()=>rmSync(root,{recursive:true,force:true})};}

test('install replaces obsolete files, preserves settings and other plugins, and records a usable backup',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:older,home:s.home,stop});mkdirSync(s.paths.data,{recursive:true});const settings='{"language":"zh-CN","contextLimit":1000000}';writeFileSync(join(s.paths.data,'settings.json'),settings);writeFileSync(join(s.paths.installed,'obsolete.txt'),'old');
    const result=await installPlugin({bundle:original,home:s.home,stop});assert.equal(result.version,original.version);assert.ok(existsSync(join(result.backup,'obsolete.txt')));assert.equal(existsSync(join(s.paths.installed,'obsolete.txt')),false);assert.equal(readFileSync(join(s.paths.data,'settings.json'),'utf8'),settings);
    for (const reqLibFile of ['native-motion.mjs','office-preview.mjs','local-html-preview.mjs','office-preview-vendor.js','native-office-preview.js','sidecar-office-ui.mjs']) {
      assert.equal(existsSync(join(s.paths.installed,'lib',reqLibFile)),true,`expected installed lib/${reqLibFile}`);
    }
    const config=JSON.parse(readFileSync(s.paths.config));assert.deepEqual(config.plugins.other,{enabled:true});assert.equal(config.userSettings.language,'zh-CN');assert.equal(config.plugins['agy-powertools'].enabled,true);
    assert.ok(!readdirSync(join(s.paths.root,'config','plugins')).some(name=>name.startsWith('.agy-powertools-stage')));
  }finally{s.clean();}
});

test('startup failure restores old plugin and original registration without changing chat data',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:older,home:s.home,stop});mkdirSync(join(s.paths.brain,'chat'),{recursive:true});writeFileSync(join(s.paths.brain,'chat','history.db'),'original chat');
    const before=readFileSync(join(s.paths.installed,'plugin.json'));await assert.rejects(()=>installPlugin({bundle:newer,home:s.home,stop,verify:async()=>{throw Error('startup failed');}}),error=>error.rolledBack===true);
    assert.deepEqual(readFileSync(join(s.paths.installed,'plugin.json')),before);assert.equal(JSON.parse(readFileSync(s.paths.config)).plugins['agy-powertools'].enabled,true);assert.equal(readFileSync(join(s.paths.brain,'chat','history.db'),'utf8'),'original chat');
  }finally{s.clean();}
});

test('purge removes owned files, runtime data and registration while preserving native chats and unrelated logs',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:original,home:s.home,stop});mkdirSync(s.paths.sidecars,{recursive:true});writeFileSync(join(s.paths.sidecars,'sidecar.log'),'plugin');
    const logs=join(s.paths.brain,'chat','.system_generated','logs');mkdirSync(logs,{recursive:true});writeFileSync(join(logs,'transcript.jsonl'),'native transcript');writeFileSync(join(logs,'powertools-telemetry.jsonl'),JSON.stringify({pluginId:'agy-powertools'}));writeFileSync(join(logs,'telemetry.jsonl'),JSON.stringify({belongs:'another plugin'}));
    atomicJson(s.paths.config,{plugins:{other:{enabled:true},'agy-powertools':{enabled:true}},sidecars:{'agy-powertools/inspector':{},'other/tool':{keep:true}},userSettings:{keep:true}});
    const result=await uninstallPlugin({home:s.home,stop});assert.equal(result.retained.length,1);assert.equal(existsSync(s.paths.installed),false);assert.equal(existsSync(s.paths.data),false);assert.equal(existsSync(s.paths.sidecars),false);assert.equal(existsSync(join(logs,'powertools-telemetry.jsonl')),false);assert.equal(readFileSync(join(logs,'transcript.jsonl'),'utf8'),'native transcript');assert.equal(existsSync(join(logs,'telemetry.jsonl')),true);
    const config=JSON.parse(readFileSync(s.paths.config));assert.equal(config.plugins['agy-powertools'],undefined);assert.deepEqual(config.plugins.other,{enabled:true});assert.equal(config.sidecars['agy-powertools/inspector'],undefined);assert.deepEqual(config.sidecars['other/tool'],{keep:true});assert.deepEqual(config.userSettings,{keep:true});
    await uninstallPlugin({home:s.home,stop});assert.equal(existsSync(s.paths.data),false);
  }finally{s.clean();}
});

test('keep-settings uninstall retains preferences and removes the installed plugin',async()=>{
  const s=sandbox();try{await installPlugin({bundle:original,home:s.home,stop});writeFileSync(join(s.paths.data,'settings.json'),'{}');await uninstallPlugin({home:s.home,purge:false,stop});assert.equal(existsSync(s.paths.installed),false);assert.equal(readFileSync(join(s.paths.data,'settings.json'),'utf8'),'{}');}finally{s.clean();}
});

test('legacy installer backups are purged only when registered and identified as this plugin',async()=>{
  const s=sandbox();try{
    const source=join(s.root,'source');writePackage(original,source);const owned=join(source,'.backups','installed-2026-11-15T00-00-00-000Z'),foreign=join(source,'.backups','installed-2026-11-14T00-00-00-000Z');mkdirSync(owned,{recursive:true});mkdirSync(foreign,{recursive:true});atomicJson(join(owned,'plugin.json'),{name:'agy-powertools'});atomicJson(join(foreign,'plugin.json'),{name:'other'});
    await installPlugin({source,home:s.home,stop});await uninstallPlugin({home:s.home,stop});assert.equal(existsSync(owned),false);assert.equal(existsSync(foreign),true);assert.equal(existsSync(join(source,'package.json')),true);
  }finally{s.clean();}
});

test('invalid package paths, checksums, versions and symlink destinations cannot overwrite other files',async()=>{
  const s=sandbox();try{
    for(const path of ['../outside','lib/../../outside','lib/CON','lib/x.','lib/C:\\outside']){const broken=structuredClone(original);broken.files[0].path=path;assert.throws(()=>validatePackage(broken));}
    const broken=structuredClone(original);broken.files[0].sha256='0'.repeat(64);assert.throws(()=>validatePackage(broken),/校验/);assert.throws(()=>decodePackage(encodePackage(original),'9.9.9'),/信息/);
    const external=join(s.root,'external');mkdirSync(external);mkdirSync(join(s.paths.root,'config','plugins'),{recursive:true});symlinkSync(external,s.paths.installed,process.platform==='win32'?'junction':'dir');
    await assert.rejects(()=>installPlugin({bundle:original,home:s.home,stop}),/符号链接/);assert.deepEqual(readdirSync(external),[]);
  }finally{s.clean();}
});

test('corrupt configuration is not overwritten during installation',async()=>{
  const s=sandbox();try{writeFileSync(s.paths.config,'{incomplete');await assert.rejects(()=>installPlugin({bundle:original,home:s.home,stop}));assert.equal(readFileSync(s.paths.config,'utf8'),'{incomplete');}finally{s.clean();}
});

test('verified update installs in a sandbox; bad downloads leave the existing version untouched',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:older,home:s.home,stop});const bytes=encodePackage(newer),job=join(s.paths.data,'jobs','test');mkdirSync(job,{recursive:true});
    const plan={format:1,home:s.home,version:newer.version,job,asset:{name:releaseName(newer.version),url:'https://github.com/test/project/releases/download/v2.14.0/package.bundle.gz',sha256:sha256(bytes)}};
    await runUpdateJob(plan,{fetcher:async()=>new Response(bytes),verify:async({paths,version})=>assert.equal(JSON.parse(readFileSync(join(paths.installed,'plugin.json'))).version,version)});
    assert.equal(updateStatus(s.home).status,'completed');assert.equal(existsSync(job),false);
    mkdirSync(job,{recursive:true});await assert.rejects(()=>runUpdateJob({...plan,asset:{...plan.asset,sha256:'0'.repeat(64)}},{fetcher:async()=>new Response(bytes),verify:async()=>{throw Error('should not install');}}),/校验/);assert.equal(JSON.parse(readFileSync(join(s.paths.installed,'plugin.json'))).version,newer.version);
  }finally{s.clean();}
});

test('update startup failure rolls back and reports rollback instead of success',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:older,home:s.home,stop});const bytes=encodePackage(newer),job=join(s.paths.data,'jobs','failure');mkdirSync(job,{recursive:true});
    await assert.rejects(()=>runUpdateJob({format:1,home:s.home,version:newer.version,job,asset:{name:releaseName(newer.version),url:'https://github.com/test/project/releases/download/v2.14.0/package.bundle.gz',sha256:sha256(bytes)}},{fetcher:async()=>new Response(bytes),verify:async()=>{throw Error('cannot start');}}));
    assert.equal(updateStatus(s.home).status,'rolled-back');assert.equal(JSON.parse(readFileSync(join(s.paths.installed,'plugin.json'))).version,older.version);
  }finally{s.clean();}
});

test('beta install rechecks the channel and verifies and installs a prerelease bundle', async () => {
  const s = sandbox();
  try {
    const beta = variant('2.20.0-beta.1');
    const bytes = encodePackage(beta);
    const release = {
      tag_name: 'v' + beta.version, prerelease: true,
      assets: [{ name: releaseName(beta.version), state: 'uploaded', digest: 'sha256:' + sha256(bytes) }]
    };
    let plan;
    await startUpdate({
      home: s.home, currentVersion: older.version, expectedVersion: beta.version, channel: 'beta',
      project: { githubUrl: 'https://github.com/test/project' },
      fetcher: async url => {
        assert.equal(url, 'https://api.github.com/repos/test/project/releases?per_page=10');
        return Response.json([release]);
      },
      launch: async (_script, path) => { plan = JSON.parse(readFileSync(path)); return process.pid; }
    });
    await runUpdateJob(plan, {
      fetcher: async () => new Response(bytes),
      verify: async ({ paths, version }) => {
        assert.equal(version, beta.version);
        assert.equal(JSON.parse(readFileSync(join(paths.installed, 'plugin.json'))).version, version);
      }
    });
    assert.equal(updateStatus(s.home).status, 'completed');
    await assert.rejects(startUpdate({
      home: s.home, currentVersion: beta.version, expectedVersion: '2.19.1', channel: 'stable',
      project: { githubUrl: 'https://github.com/test/project' },
      fetcher: async () => Response.json({ tag_name: 'v2.19.1' })
    }), error => error.code === 'VERSION_CHANGED');
  } finally {
    s.clean();
  }
});

test('update preparation refuses unconfigured repositories and stale user-selected versions',async()=>{
  const s=sandbox();try{
    await assert.rejects(()=>startUpdate({home:s.home,currentVersion:original.version,expectedVersion:'2.14.0',project:{githubUrl:''}}),/版本/);
    assert.equal(existsSync(join(s.paths.data,'jobs')),false);
  }finally{s.clean();}
});

test('update handoff copies a self-contained helper and rejects concurrent jobs',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:older,home:s.home,stop});const bytes=encodePackage(newer),name=releaseName(newer.version);let captured;
    const fetcher=async()=>new Response(JSON.stringify({tag_name:'v'+newer.version,assets:[{name,state:'uploaded',digest:'sha256:'+sha256(bytes)}]}));
    const result=await startUpdate({home:s.home,currentVersion:older.version,expectedVersion:newer.version,project:{githubUrl:'https://github.com/test/project'},fetcher,launch:async(script,path)=>{captured={script,path};return process.pid;}});
    assert.equal(result.status,'preparing');assert.ok(existsSync(captured.script));assert.ok(captured.script.startsWith(join(s.paths.data,'jobs')));assert.ok(!captured.script.startsWith(s.paths.installed));
    await assert.rejects(()=>startUpdate({home:s.home,currentVersion:older.version,expectedVersion:newer.version,project:{githubUrl:'https://github.com/test/project'},fetcher}),/更新正在进行/);
    const plan=JSON.parse(readFileSync(captured.path));await runUpdateJob(plan,{fetcher:async()=>new Response(bytes),verify:async()=>{}});assert.equal(existsSync(join(s.paths.data,'update.lock')),false);
  }finally{s.clean();}
});

test('checksum-file fallback verifies the exact release asset and cleans partial jobs on error',async()=>{
  const s=sandbox();try{
    await installPlugin({bundle:older,home:s.home,stop});const bytes=encodePackage(newer),name=releaseName(newer.version),job=join(s.paths.data,'jobs','checksum');mkdirSync(job,{recursive:true});
    const plan={format:1,home:s.home,version:newer.version,job,asset:{name,url:'https://github.com/test/project/releases/download/v2.14.0/package.bundle.gz',checksumUrl:'https://github.com/test/project/releases/download/v2.14.0/package.bundle.gz.sha256'}};
    await runUpdateJob(plan,{fetcher:async url=>new Response(url.endsWith('.sha256')?sha256(bytes)+'  '+name+'\n':bytes),verify:async()=>{}});assert.equal(updateStatus(s.home).status,'completed');
    mkdirSync(job,{recursive:true});await assert.rejects(()=>runUpdateJob(plan,{fetcher:async()=>new Response(sha256(bytes)+'  another-file\n'),verify:async()=>{}}),/校验/);assert.equal(existsSync(job),false);
  }finally{s.clean();}
});

test('runtime shutdown uses a private local endpoint and never kills a process by stored pid',async()=>{
  const s=sandbox();let close,stopped=false,exited=false;try{
    const directory=join(s.paths.data,'runtime');close=await serveRuntime({directory,version:original.version,stop:async()=>{stopped=true;},health:async()=>({healthy:true}),exit:()=>{exited=true;}});
    const record=runtimeRecords(directory)[0];assert.equal((await fetch(`http://127.0.0.1:${record.port}/health`)).status,403);
    assert.equal((await waitForRuntime(directory,original.version,{timeout:1000})).healthy,true);
    await stopRuntimes(directory,{purge:true});assert.equal(stopped,true);assert.equal(exited,true);assert.equal(runtimeRecords(directory).length,0);
  }finally{await close?.();s.clean();}
});

test('Windows occupied working directories use verified file replacement and retain rollback support',{skip:process.platform!=='win32'},async()=>{
  const s=sandbox();let child;
  try{
    await installPlugin({bundle:older,home:s.home,stop});mkdirSync(join(s.paths.installed,'lib','type-change'));writeFileSync(join(s.paths.installed,'lib','type-change','old'),'old');
    child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{cwd:join(s.paths.installed,'sidecars','inspector'),windowsHide:true,stdio:'ignore'});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
    const changed=structuredClone(original),data=Buffer.from('new file');changed.files.push({path:'lib/type-change',data:data.toString('base64'),sha256:sha256(data)});
    const result=await installPlugin({bundle:changed,home:s.home,stop});assert.equal(result.replacement,'in-place');assert.equal(readFileSync(join(s.paths.installed,'lib','type-change'),'utf8'),'new file');
    await assert.rejects(()=>installPlugin({bundle:newer,home:s.home,stop,verify:async()=>{throw Error('bad startup');}}),error=>error.rolledBack===true);
    assert.equal(JSON.parse(readFileSync(join(s.paths.installed,'plugin.json'))).version,original.version);
  }finally{if(child?.pid){const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited;}s.clean();}
});

test('a separate update helper survives replacing its installed origin and confirms a restarted runtime',async()=>{
  const s=sandbox();let oldClose,newClose,timer,childPromise;
  try{
    await installPlugin({bundle:older,home:s.home,stop});const directory=join(s.paths.data,'runtime');
    oldClose=await serveRuntime({directory,version:older.version,stop:async()=>{},health:async()=>({healthy:true}),exit:()=>{}});
    const bytes=encodePackage(newer),fetchModule=join(s.root,'fake-github.mjs');
    writeFileSync(fetchModule,`const original=globalThis.fetch;globalThis.fetch=async(url,options)=>String(url).startsWith('https://github.com/test/project/releases/download/')?new Response(Buffer.from('${bytes.toString('base64')}','base64')):original(url,options);`);
    let starting=false;
    timer=setInterval(async()=>{try{if(!newClose&&!starting&&JSON.parse(readFileSync(join(s.paths.installed,'plugin.json'))).version===newer.version&&JSON.parse(readFileSync(s.paths.config)).plugins['agy-powertools'].enabled){starting=true;newClose=await serveRuntime({directory,version:newer.version,stop:async()=>{},health:async()=>({healthy:true}),exit:()=>{}});}}catch{}},25);
    const name=releaseName(newer.version);
    await startUpdate({home:s.home,currentVersion:older.version,expectedVersion:newer.version,project:{githubUrl:'https://github.com/test/project'},fetcher:async()=>new Response(JSON.stringify({tag_name:'v'+newer.version,assets:[{name,state:'uploaded',digest:'sha256:'+sha256(bytes)}]})),launch:async(script,plan)=>{
      const env={...process.env,NO_PROXY:'github.com'};for(const key of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])delete env[key];
      const log=join(s.root,'worker.log'),fd=openSync(log,'w');
      let child;
      try {
        child=spawn(process.execPath,['--import',pathToFileURL(fetchModule).href,script,plan],{cwd:s.root,env,windowsHide:true,stdio:['ignore','ignore',fd]});
      } finally { closeSync(fd); }
      childPromise=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error(readFileSync(log,'utf8')||'worker failed')));});
      await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
      return child.pid;
    }});
    await childPromise;assert.equal(updateStatus(s.home).status,'completed');assert.equal(JSON.parse(readFileSync(join(s.paths.installed,'plugin.json'))).version,newer.version);assert.ok(newClose);assert.equal(readdirSync(join(s.paths.data,'jobs')).length,0);
  }finally{clearInterval(timer);await oldClose?.();await newClose?.();s.clean();}
});

test('worker bootstrap discovers the system proxy once for checksum and package downloads', async t => {
  const s = sandbox(), parentEnv = process.env, execFile = childProcess.execFile;
  const proxy = createServer(), tunnels = [];
  proxy.on('connect', (req, socket) => {
    tunnels.push(req.url);
    socket.end('HTTP/1.1 407 Proxy Authentication Required\r\n\r\n');
  });
  const host = process.platform === 'linux' ? '127.0.0.2' : '127.0.0.1';
  await new Promise(resolve => proxy.listen(0, host, resolve));
  const port = proxy.address().port;
  let queries = 0, launch;
  try {
    process.env = Object.fromEntries(Object.entries(parentEnv).filter(([key]) => !/^(https?|no|all)_proxy$/i.test(key)));
    t.mock.method(childProcess, 'spawn', (_exe, args, opts) => {
      launch = { args, env: opts.env };
      const child = Object.assign(new EventEmitter(), { pid: process.pid, unref() {} });
      queueMicrotask(() => child.emit('spawn'));
      return child;
    });
    childProcess.execFile = (file, args, opts, done) => {
      assert.equal(opts.windowsHide, true);
      if (file === 'gsettings' && args.at(-1) !== 'mode') {
        const value = args.at(-1) === 'port' ? String(port) : host;
        return done(null, args[1].endsWith('.https') ? value : '', '');
      }
      queries++;
      const value = file.endsWith('reg.exe') ? `    ProxyEnable REG_DWORD 1\n    ProxyServer REG_SZ ${host}:${port}`
        : file.endsWith('scutil') ? `HTTPSEnable : 1\nHTTPSProxy : ${host}\nHTTPSPort : ${port}` : "'manual'";
      done(null, value, '');
    };
    syncBuiltinESMExports();
    const name = releaseName(newer.version);
    await startUpdate({
      home: s.home, currentVersion: older.version, expectedVersion: newer.version,
      project: { githubUrl: 'https://github.com/test/project' },
      fetcher: async () => Response.json({ tag_name: 'v' + newer.version, assets: [
        { name, state: 'uploaded' }, { name: name + '.sha256', state: 'uploaded' }
      ] })
    });
    assert.equal(queries, 0);
    assert.equal(launch.env.NODE_USE_ENV_PROXY, '0');
    assert.equal(launch.env.HTTPS_PROXY, undefined);
    process.env = launch.env;
    const [script, planPath] = launch.args;
    const plan = JSON.parse(readFileSync(planPath));
    const worker = await import(new URL('../lib/update-manager.mjs', pathToFileURL(script)));
    const downloads = [];
    t.mock.method(globalThis, 'fetch', async url => {
      downloads.push(url);
      return new Response(url.endsWith('.sha256') ? '0'.repeat(64) + '  ' + name : 'invalid package');
    });
    await assert.rejects(worker.runUpdateJob(plan), /安装包校验失败/);
    assert.equal(queries, 1);
    assert.deepEqual(tunnels, ['github.com:443', 'github.com:443']);
    assert.deepEqual(downloads, [plan.asset.checksumUrl, plan.asset.url]);
  } finally {
    process.env = parentEnv;
    childProcess.execFile = execFile;
    t.mock.restoreAll();
    syncBuiltinESMExports();
    await new Promise(resolve => proxy.close(resolve));
    s.clean();
  }
});

test('packaged README files strip remote badge images for Antigravity plugin overview',()=>{
  for(const name of ['README.md','README_EN.md']){
    const entry=original.files.find(file=>file.path===name);
    assert.ok(entry);
    const text=Buffer.from(entry.data,'base64').toString('utf8');
    assert.equal(text.includes('img.shields.io'),false);
    assert.equal(text.includes('/badge.svg'),false);
    assert.equal(text.includes('plugin-badges:start'),false);
    assert.equal(text.includes('\u00b7'),false);
    assert.ok(text.includes(`v${original.version} | MIT License`));
  }
  assert.ok(readFileSync(resolve('README.md'),'utf8').includes('img.shields.io'));
});

test('package excludes docs/images screenshots, bootstrap copies all worker imports, updateStatus clears stale completed state (Issue #47), and waitForRuntime accepts booted sidecar without compat error', async () => {
  // 1. Package excludes docs/images/ so bundle.gz stays lightweight (~250KB instead of ~5MB)
  assert.equal(original.files.some(f => f.path.startsWith('docs/images/')), false);

  // 2. Every transitive local .mjs import of scripts/update-worker.mjs is included in update-manager bootstrap list
  const seen = new Set();
  const walk = rel => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const src = readFileSync(resolve(rel), 'utf8');
    for (const m of src.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const target = join(resolve(rel, '..'), m[1]);
      walk(target.slice(resolve('.').length + 1).replaceAll('\\', '/'));
    }
  };
  walk('scripts/update-worker.mjs');
  const umSrc = readFileSync(resolve('lib/update-manager.mjs'), 'utf8');
  for (const mod of seen) {
    if (mod.startsWith('lib/') && mod.endsWith('.mjs')) {
      const name = mod.slice(4, -4);
      assert.ok(umSrc.includes(`'${name}'`), `Missing lib/${name}.mjs in update-manager bootstrap copy list`);
    } else if (/^scripts\/.*\.mjs$/.test(mod) && mod !== 'scripts/update-worker.mjs') {
      assert.fail(`Unexpected reverse import from lib/ into ${mod}`);
    }
  }

  // 3. Issue #47: updateStatus auto-clears stale completed state once currentVersion >= recorded version, and external installPlugin clears stale state
  const s = sandbox();
  let close;
  try {
    mkdirSync(s.paths.data, { recursive: true });
    atomicJson(join(s.paths.data, 'update-state.json'), { status: 'completed', version: '2.15.1', at: Date.now() });
    assert.equal(updateStatus(s.home, '2.15.0').status, 'completed');
    assert.equal(updateStatus(s.home, '2.15.5').status, 'idle');
    assert.equal(existsSync(join(s.paths.data, 'update-state.json')), false);

    atomicJson(join(s.paths.data, 'update-state.json'), { status: 'completed', version: '2.15.1', at: Date.now() });
    await installPlugin({ bundle: original, home: s.home, stop });
    assert.equal(existsSync(join(s.paths.data, 'update-state.json')), false);

    // 4. waitForRuntime accepts a cleanly booted sidecar with healthy=false & no compatibilityError (e.g. awaiting debug port restart)
    const dir = join(s.paths.data, 'runtime');
    close = await serveRuntime({ directory: dir, version: original.version, stop: async () => {}, health: async () => ({ healthy: false, compatibilityError: '' }), exit: () => {} });
    const booted = await waitForRuntime(dir, original.version, { timeout: 4500 });
    assert.equal(booted.version, original.version);
  } finally {
    await close?.();
    s.clean();
  }
});

test('release includes locale modules, Beta AI runtime files, static Windows relaunch scripts, and omits localized repository guides', () => {
  const names = new Set(original.files.map(file=>file.path));
  for (const lang of ['index','fr','ja','ko','de','es','ru','vi','pt-BR','tr','th']) assert.ok(names.has(`lib/locales/${lang}.mjs`));
  {
    const strippedTh = structuredClone(original);
    strippedTh.files = strippedTh.files.filter(f => f.path !== 'lib/locales/th.mjs');
    assert.throws(() => validatePackage(strippedTh), /缺少必要文件/);
  }
  assert.ok(names.has('lib/atomic-fs.mjs'));
  assert.ok(names.has('lib/custom-css-themes.mjs'));
  for (const betaFile of ['lib/custom-css-themes.mjs','lib/native-motion.mjs','lib/ai-provider.mjs','lib/model-context.mjs','lib/external-compaction.mjs','lib/relaunch-worker.mjs','lib/translator.mjs','lib/intent-predictor.mjs','lib/native-beta-ai.js']) {
    assert.ok(names.has(betaFile), `missing required Beta file ${betaFile}`);
    const stripped = structuredClone(original);
    stripped.files = stripped.files.filter(f => f.path !== betaFile);
    assert.throws(() => validatePackage(stripped), /缺少必要文件/);
  }
  assert.ok(names.has('lib/relaunch-worker.mjs'));
  assert.ok(names.has('scripts/relaunch-worker.mjs'));
  assert.ok(names.has('scripts/relaunch-antigravity.cmd'));
  assert.equal(names.has('scripts/relaunch-antigravity.vbs'), false);
  assert.equal([...names].some(name => name.endsWith('.vbs')), false);
  assert.ok(names.has('scripts/launch-macos.mjs'));
  assert.ok(names.has('scripts/launch-windows.mjs'));
  assert.ok(![...names].some(name=>/^docs\/README_/.test(name)));
});

function relocateGemini(s){
  const target=join(s.root,'relocated gemini');
  renameSync(s.paths.root,target);
  symlinkSync(target,s.paths.root,process.platform==='win32'?'junction':'dir');
  return target;
}

test('Issue #96: Windows relocated .gemini junction supports install, update handoff, mid-operation TOCTOU pinning, and uninstall while rejecting inner/dangling/root links', { skip: process.platform !== 'win32' }, async () => {
  const s = sandbox();
  try {
    const targetGemini = relocateGemini(s);
    const marker = join(targetGemini, 'keep.txt');
    writeFileSync(marker, 'keep');

    // installationPaths keeps logical paths.root; maintenancePaths pins real destination
    const realTargetGemini = realpathSync.native ? realpathSync.native(targetGemini) : realpathSync(targetGemini);
    assert.equal(s.paths.root, join(resolve(s.home), '.gemini'));
    assert.equal(lstatSync(s.paths.root).isSymbolicLink(), true);
    assert.equal(maintenancePaths(s.home).root, realTargetGemini);

    // 1. Fresh install + startUpdate + runUpdateJob through .gemini junction succeed
    const installed = await installPlugin({ bundle: older, home: s.home, stop });
    assert.equal(installed.version, older.version);
    assert.equal(JSON.parse(readFileSync(join(targetGemini, 'config', 'plugins', 'agy-powertools', 'plugin.json'), 'utf8')).version, older.version);

    const bytes = encodePackage(newer), name = releaseName(newer.version);
    let plan;
    await startUpdate({
      home: s.home,
      currentVersion: older.version,
      expectedVersion: newer.version,
      project: { githubUrl: 'https://github.com/test/project' },
      fetcher: async () => Response.json({ tag_name: 'v' + newer.version, assets: [{ name, state: 'uploaded', digest: 'sha256:' + sha256(bytes) }] }),
      launch: async (script, file) => {
        assert.ok(existsSync(script));
        plan = JSON.parse(readFileSync(file, 'utf8'));
        return process.pid;
      }
    });
    assert.equal(plan.home, s.home);
    assert.equal(plan.expectedRoot, realTargetGemini);
    assert.equal(updateStatus(s.home).status, 'preparing');
    await runUpdateJob(plan, {
      fetcher: async () => new Response(bytes),
      verify: async ({ paths: p, version }) => {
        assert.equal(JSON.parse(readFileSync(join(p.installed, 'plugin.json'), 'utf8')).version, version);
      }
    });
    assert.equal(updateStatus(s.home).status, 'completed');
    assert.equal(existsSync(plan.job), false);
    assert.equal(JSON.parse(readFileSync(join(targetGemini, 'config', 'plugins', 'agy-powertools', 'plugin.json'), 'utf8')).version, newer.version);

    // 2. Mid-operation TOCTOU junction swap is caught by assertPinnedPath without touching swapped target
    const swappedTarget = join(s.root, 'swapped-gemini');
    mkdirSync(join(swappedTarget, 'config', 'plugins', 'agy-powertools'), { recursive: true });
    writeFileSync(join(swappedTarget, 'sentinel.txt'), 'untouched');
    await assert.rejects(() => installPlugin({
      bundle: original,
      home: s.home,
      stop: async () => {
        unlinkSync(s.paths.root);
        symlinkSync(swappedTarget, s.paths.root, 'junction');
      }
    }), /目录已更改/);
    assert.equal(readFileSync(join(swappedTarget, 'sentinel.txt'), 'utf8'), 'untouched');
    // Restore original junction and verify uninstall leaves junction + marker intact
    unlinkSync(s.paths.root);
    symlinkSync(targetGemini, s.paths.root, 'junction');

    const removed = await uninstallPlugin({ home: s.home, purge: true, stop });
    assert.equal(removed.removed, true);
    assert.equal(lstatSync(s.paths.root).isSymbolicLink(), true);
    assert.equal(readFileSync(marker, 'utf8'), 'keep');
    assert.equal(existsSync(s.paths.installed), false);
    assert.equal(existsSync(s.paths.data), false);
  } finally {
    s.clean();
  }
});

test('Issue #96 & PR #103: nested data links, home symlinks, dangling/volume-root links, and POSIX .gemini symlinks are strictly rejected', async () => {
  const linkType = process.platform === 'win32' ? 'junction' : 'dir';

  // 1. Nested data link (including updateStatus cleanup) stays strictly off limits on all platforms
  const s1 = sandbox();
  try {
    if (process.platform === 'win32') relocateGemini(s1);
    const external = join(s1.root, 'external');
    const stateFile = join(external, 'plugin_data', 'agy-powertools', 'update-state.json');
    atomicJson(stateFile, { status: 'completed', version: older.version });
    symlinkSync(external, join(s1.paths.root, 'antigravity'), linkType);
    assert.equal(updateStatus(s1.home, older.version).status, 'idle');
    assert.equal(existsSync(stateFile), true, 'updateStatus must not unlink through a nested symlink');
    assert.throws(() => updateState(s1.home, { status: 'preparing' }), /符号链接/);
    await assert.rejects(() => startUpdate({ home: s1.home }), /符号链接/);
    await assert.rejects(() => installPlugin({ bundle: older, home: s1.home, stop }), /符号链接/);
    await assert.rejects(() => uninstallPlugin({ home: s1.home, stop }), /符号链接/);
    assert.deepEqual(readdirSync(join(external, 'plugin_data', 'agy-powertools')), ['update-state.json']);
  } finally {
    s1.clean();
  }

  // 2. update worker rejects a linked ancestor before cleaning up its job
  const s2 = sandbox();
  try {
    const external = join(s2.root, 'external');
    const job = join(s2.paths.data, 'jobs', 'example');
    mkdirSync(join(external, 'plugin_data', 'agy-powertools', 'jobs', 'example'), { recursive: true });
    symlinkSync(external, join(s2.paths.root, 'antigravity'), linkType);
    await assert.rejects(() => runUpdateJob({ format: 1, home: s2.home, version: newer.version, asset: { name: 'bundle' }, job }), /符号链接/);
    assert.equal(existsSync(job), true);
  } finally {
    s2.clean();
  }

  // 3. Symlinked home directory is rejected by maintenancePaths / installPlugin
  const s3 = sandbox();
  try {
    const linkedHome = join(s3.root, 'linked-home');
    symlinkSync(s3.home, linkedHome, linkType);
    assert.throws(() => maintenancePaths(linkedHome), /符号链接/);
    await assert.rejects(() => installPlugin({ bundle: older, home: linkedHome, stop }), /符号链接/);
  } finally {
    s3.clean();
  }

  // 4. Direct assertOwnedPath allowRootLink checks (dangling, volume-root, inner link, strict default)
  const root = mkdtempSync(join(tmpdir(), 'agy-owned-link-'));
  try {
    const targetGemini = join(root, 'target-gemini');
    mkdirSync(join(targetGemini, 'config', 'plugins', 'agy-powertools'), { recursive: true });
    const home = join(root, 'home');
    mkdirSync(home, { recursive: true });
    const paths = installationPaths(home);
    symlinkSync(targetGemini, paths.root, linkType);
    assert.throws(() => assertOwnedPath(paths.root, paths.installed), /符号链接/);
    const innerExternal = join(root, 'inner-external');
    mkdirSync(innerExternal, { recursive: true });
    const innerLink = join(paths.installed, 'evil-link');
    symlinkSync(innerExternal, innerLink, linkType);
    assert.throws(() => assertOwnedPath(paths.root, join(innerLink, 'file.txt'), { allowRootLink: true }), /符号链接/);
    unlinkSync(innerLink);

    const danglingHome = join(root, 'dangling-home');
    mkdirSync(danglingHome, { recursive: true });
    const danglingPaths = installationPaths(danglingHome);
    symlinkSync(join(root, 'does-not-exist'), danglingPaths.root, linkType);
    assert.throws(() => assertOwnedPath(danglingPaths.root, danglingPaths.installed, { allowRootLink: true }), /符号链接/);
    unlinkSync(danglingPaths.root);

    const fsRootHome = join(root, 'fsroot-home');
    mkdirSync(fsRootHome, { recursive: true });
    const fsRootPaths = installationPaths(fsRootHome);
    const fsRoot = parsePath(resolve(root)).root;
    symlinkSync(fsRoot, fsRootPaths.root, linkType);
    try {
      assert.throws(() => assertOwnedPath(fsRootPaths.root, fsRootPaths.installed, { allowRootLink: true }), /根目录/);
      assert.throws(() => maintenancePaths(fsRootHome, { allowRootLink: true }), /根目录/);
    } finally {
      unlinkSync(fsRootPaths.root);
    }
    unlinkSync(paths.root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a POSIX .gemini symlink is still rejected', { skip: process.platform === 'win32' }, async () => {
  const s = sandbox();
  try {
    relocateGemini(s);
    await assert.rejects(() => installPlugin({ bundle: older, home: s.home, stop }), /符号链接/);
    await assert.rejects(() => uninstallPlugin({ home: s.home, stop }), /符号链接/);
    assert.throws(() => updateState(s.home, { status: 'preparing' }), /符号链接/);
    assert.equal(updateStatus(s.home).status, 'idle');
  } finally {
    s.clean();
  }
});

test('Issue #93 & PR #105: sidecar.json and update-manager explicitly disable NODE_USE_ENV_PROXY=0 so SOCKS5h proxies never crash bootstrap, and pricing store supports proxy-aware injectable fetcher', async () => {
  const sidecarCfg = JSON.parse(readFileSync(resolve('sidecars/inspector/sidecar.json'), 'utf8'));
  assert.equal(sidecarCfg.env?.NODE_USE_ENV_PROXY, '0');
  const umSrc = readFileSync(resolve('lib/update-manager.mjs'), 'utf8');
  assert.equal(/NODE_USE_ENV_PROXY\s*:\s*['"]1['"]/.test(umSrc), false);
  assert.match(umSrc, /NODE_USE_ENV_PROXY\s*:\s*['"]0['"]/);

  // Verify manifest env overrides an inherited NODE_USE_ENV_PROXY=1 + socks5h:// proxy cleanly
  const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/proxy|node_options/i.test(key)));
  const probe = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { createServer } from 'node:http';
    const server = createServer((_req, res) => res.end('local-cdp'));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/json/list');
      assert.equal(await response.text(), 'local-cdp');
    } finally { server.close(); }
  `], {
    env: {
      ...cleanEnv,
      NODE_USE_ENV_PROXY: '1',
      HTTP_PROXY: 'socks5h://127.0.0.1:1',
      HTTPS_PROXY: 'socks5h://127.0.0.1:1',
      ...sidecarCfg.env
    },
    stdio: ['ignore', 'ignore', 'inherit'],
    timeout: 10000,
    windowsHide: true
  });
  assert.equal(probe.status, 0, probe.error?.message || probe.stderr);

  const dir = mkdtempSync(join(tmpdir(), 'agy-pricing-fetch-'));
  try {
    const requested = [];
    const store = createPricingStore(dir, {
      fetcher: async (url, opts) => {
        requested.push({ url, opts });
        if (String(url).includes('aistudio.google.com')) {
          return {
            ok: true,
            status: 200,
            async text() {
              return '## Gemini 4 Neon {% id="gemini-4-neon" %}\n{% tab title="Standard" %}\n* Input price\n* $3.50\n---\n* Output price\n* $16.00\n---\n* Context caching price\n* $0.20\n---\n{% /tab %}';
            }
          };
        }
        return { ok: true, status: 200, async text() { return ''; } };
      }
    });
    const refreshed = await store.refresh();
    assert.equal(refreshed.status, 'live');
    assert.equal(requested.length, 2);
    assert.equal(requested[0].opts.timeoutMs, 10000);
    assert.equal(requested[1].opts.timeoutMs, 8000);
    const neon = refreshed.rates.find(r => r.model === 'gemini-4-neon');
    assert.equal(neon.input, 3.5);
    assert.equal(neon.output, 16);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Issue #124: startUpdate attaches VERSION_CHANGED + latestRelease on mismatch and native-host refreshes update-check.json', async () => {
  const s = sandbox();
  const fetchBefore = globalThis.fetch;
  let hostStop;
  try {
    const latestVer = '9.99.2';
    const latestAssetName = releaseName(latestVer);
    const digest = 'a'.repeat(64);
    const newerFetcher = async () => new Response(JSON.stringify({
      tag_name: 'v' + latestVer,
      body: 'Release notes for ' + latestVer,
      assets: [{ name: latestAssetName, state: 'uploaded', digest: 'sha256:' + digest }]
    }));

    // 1. Newer release available than expectedVersion -> throws VERSION_CHANGED with latestRelease
    await assert.rejects(
      () => startUpdate({
        home: s.home,
        currentVersion: '2.16.0',
        expectedVersion: '9.99.1',
        project: { githubUrl: 'https://github.com/test/project' },
        fetcher: newerFetcher
      }),
      err => {
        assert.equal(err.code, 'VERSION_CHANGED');
        assert.match(err.message, /版本信息已变化/);
        assert.equal(err.latestRelease?.status, 'available');
        assert.equal(err.latestRelease?.version, latestVer);
        assert.equal(err.latestRelease?.canInstall, true);
        return true;
      }
    );

    // 2. Release is already current while caller expected an older/stale version -> throws VERSION_CHANGED with latestRelease
    const currentFetcher = async () => new Response(JSON.stringify({
      tag_name: 'v2.16.0',
      body: 'Already current',
      assets: []
    }));
    await assert.rejects(
      () => startUpdate({
        home: s.home,
        currentVersion: '2.16.0',
        expectedVersion: '2.17.0',
        project: { githubUrl: 'https://github.com/test/project' },
        fetcher: currentFetcher
      }),
      err => {
        assert.equal(err.code, 'VERSION_CHANGED');
        assert.equal(err.message, '当前已是最新版本');
        assert.equal(err.latestRelease?.status, 'current');
        assert.equal(err.latestRelease?.version, '2.16.0');
        return true;
      }
    );

    // 3. native-host update.install catches VERSION_CHANGED, persists fresh release in update-check.json, and returns structured payload
    const portFile = join(s.root, 'port');
    const origin = 'https://127.0.0.1:5129';
    mkdirSync(s.paths.data, { recursive: true });
    writeFileSync(portFile, '12349\n');
    writeFileSync(join(s.paths.data, 'settings.json'), JSON.stringify({ enabled: true }));
    writeFileSync(join(s.paths.data, 'update-check.json'), JSON.stringify({
      checkedAtMs: Date.now() - 1000,
      lastClientVersion: '1.0.0',
      dismissedVersion: '',
      latest: { status: 'available', version: '9.99.1', releaseUrl: '', notes: 'stale', canInstall: true }
    }));
    globalThis.fetch = async () => ({
      json: async () => [{ id: 'w1', type: 'page', title: 'Antigravity', url: origin + '/c/a', webSocketDebuggerUrl: 'ws://127.0.0.1:12349/devtools/page/a' }]
    });

    let receiveEvent, lastReply;
    hostStop = startNativeIntegration({
      portFile,
      dataDir: s.paths.data,
      home: s.home,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      installUpdate: opts => startUpdate({
        ...opts,
        project: { githubUrl: 'https://github.com/test/project' },
        fetcher: newerFetcher
      }),
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
          if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
            vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, data) => { lastReply = JSON.parse(JSON.stringify(data)); } });
          }
          return { result: { value: false } };
        }
      })
    });

    await hostStop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 1, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    await receiveEvent({
      method: 'Runtime.bindingCalled',
      params: {
        name: '__agyPowertoolsHost',
        executionContextId: 1,
        payload: JSON.stringify({ id: 7, method: 'update.install', version: '9.99.1', clientVersion: '2.35.0' })
      }
    });

    assert.equal(lastReply?.ok, false);
    assert.equal(lastReply?.status, 'failed');
    assert.equal(lastReply?.code, 'VERSION_CHANGED');
    assert.equal(lastReply?.latest?.version, latestVer);
    assert.equal(lastReply?.latest?.status, 'available');
    assert.match(lastReply?.error || '', /版本信息已变化/);

    const persistedCheck = JSON.parse(readFileSync(join(s.paths.data, 'update-check.json'), 'utf8'));
    assert.equal(persistedCheck.latest?.version, latestVer);
    assert.equal(persistedCheck.latest?.status, 'available');
    assert.equal(persistedCheck.lastClientVersion, '2.35.0');
  } finally {
    await hostStop?.();
    globalThis.fetch = fetchBefore;
    s.clean();
  }
});

test('startUpdate reports RATE_LIMITED explicitly and succeeds via web fallback when api.github.com returns 403', async () => {
  const s = sandbox();
  try {
    await assert.rejects(
      () => startUpdate({
        home: s.home, currentVersion: older.version, expectedVersion: newer.version,
        project: { githubUrl: 'https://github.com/test/project' },
        fetcher: async () => new Response('', { status: 403 })
      }),
      err => { assert.equal(err.code, 'RATE_LIMITED'); assert.match(err.message, /检查次数过多/); return true; }
    );

    const bytes = encodePackage(newer), digest = sha256(bytes), pkg = releaseName(newer.version);
    await installPlugin({ home: s.home, bundle: older, stop });
    let capturedPlan = null;
    const started = await startUpdate({
      home: s.home, currentVersion: older.version, expectedVersion: newer.version,
      project: { githubUrl: 'https://github.com/test/project' },
      fetcher: async (url, init = {}) => {
        if (url.startsWith('https://api.github.com/')) return new Response('', { status: 403 });
        if (url.endsWith('/releases/latest') && init.method === 'HEAD') return new Response(null, { status: 302, headers: { location: `https://github.com/test/project/releases/tag/v${newer.version}` } });
        if (url.endsWith('.sha256')) return new Response(`${digest}  ${pkg}\n`, { status: 200 });
        if (url.endsWith(pkg) && init.method === 'HEAD') return new Response(null, { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/pkg' } });
        throw new Error('Unexpected URL: ' + url);
      },
      launch: async (_script, planPath) => { capturedPlan = JSON.parse(readFileSync(planPath, 'utf8')); return process.pid; }
    });
    assert.equal(started.status, 'preparing');
    assert.equal(started.version, newer.version);
    assert.equal(capturedPlan?.asset?.sha256, digest);
  } finally {
    s.clean();
  }
});

test('cross-version package validation allows future top-level entries and retired internal modules while rejecting unsafe paths, collisions, and symlinks', async () => {
  const s = sandbox();
  try {
    const extraA = Buffer.from('{"future":true}\n');
    const extraB = Buffer.from('export const ok = true;\n');
    const futureBundle = structuredClone(newer);
    futureBundle.files.push(
      { path: 'future_manifest.json', sha256: sha256(extraA), data: extraA.toString('base64') },
      { path: 'future_dir/module.mjs', sha256: sha256(extraB), data: extraB.toString('base64') }
    );
    assert.doesNotThrow(() => validatePackage(futureBundle, newer.version));

    // Unsafe paths, dotfiles, traversal, Windows reserved names, trailing dots/spaces remain rejected
    for (const unsafe of ['.hidden', '.git/config', '/etc/passwd', '../escape.js', 'future_dir/../escape.js', 'future_dir/NUL.txt', 'future_dir/COM\u00b9.txt', 'future_dir/bad.', 'future_dir/bad ']) {
      const bad = structuredClone(newer);
      const data = Buffer.from('x');
      bad.files.push({ path: unsafe, sha256: sha256(data), data: data.toString('base64') });
      assert.throws(() => validatePackage(bad, newer.version), /路径/, `Expected unsafe path to be rejected: ${unsafe}`);
    }

    // NFC Unicode equivalent duplicate paths and file-vs-directory collisions are rejected
    const nfcDup = structuredClone(newer);
    const sample = Buffer.from('hello\n');
    nfcDup.files.push(
      { path: 'extra/caf\u00e9.txt', sha256: sha256(sample), data: sample.toString('base64') },
      { path: 'extra/Cafe\u0301.txt', sha256: sha256(sample), data: sample.toString('base64') }
    );
    assert.throws(() => validatePackage(nfcDup, newer.version), /重复路径/);

    const dirConflict = structuredClone(newer);
    dirConflict.files.push(
      { path: 'extra/node', sha256: sha256(sample), data: sample.toString('base64') },
      { path: 'extra/node/child.txt', sha256: sha256(sample), data: sample.toString('base64') }
    );
    assert.throws(() => validatePackage(dirConflict, newer.version), /文件与目录路径冲突/);

    // Cross-version mode accepts retired internal modules while strict mode still enforces them
    const refactoredBundle = structuredClone(futureBundle);
    refactoredBundle.files = refactoredBundle.files.filter(f => f.path !== 'lib/translator.mjs');
    assert.throws(() => validatePackage(refactoredBundle, newer.version), /缺少必要文件/);
    assert.doesNotThrow(() => validatePackage(refactoredBundle, newer.version, { crossVersion: true }));

    // runUpdateJob installs a cross-version bundle containing new top-level files and retired internal modules
    await installPlugin({ home: s.home, bundle: older, stop });
    const bytes = gzipSync(Buffer.from(JSON.stringify(refactoredBundle)));
    const job = join(s.paths.data, 'jobs', 'cross-version-job');
    mkdirSync(job, { recursive: true });
    await runUpdateJob(
      { format: 1, home: s.home, version: newer.version, job, asset: { name: releaseName(newer.version), url: 'https://github.com/test/project/releases/download/v2.14.0/pkg.bundle.gz', sha256: sha256(bytes) } },
      { fetcher: async () => new Response(bytes), verify: async () => {} }
    );
    assert.equal(updateStatus(s.home).status, 'completed');
    assert.equal(readFileSync(join(s.paths.installed, 'future_manifest.json'), 'utf8'), '{"future":true}\n');
    assert.equal(readFileSync(join(s.paths.installed, 'future_dir', 'module.mjs'), 'utf8'), 'export const ok = true;\n');

    // writePackage rejects symlinks on destination, parent, inner target, and directory-as-file collisions before writing any files
    const external = join(s.root, 'external'), link = join(s.root, 'link'), stage = join(s.root, 'stage'), dirTarget = join(s.root, 'dir-target');
    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    mkdirSync(external);
    symlinkSync(external, link, linkType);
    assert.throws(() => writePackage(futureBundle, link), /符号链接/);
    assert.throws(() => writePackage(futureBundle, join(link, 'stage')), /符号链接/);
    mkdirSync(stage);
    symlinkSync(external, join(stage, 'future_dir'), linkType);
    assert.throws(() => writePackage(futureBundle, stage), /符号链接/);
    assert.deepEqual(readdirSync(external), []);
    mkdirSync(join(dirTarget, 'future_manifest.json'), { recursive: true });
    assert.throws(() => writePackage(futureBundle, dirTarget), /不是文件/);
  } finally {
    s.clean();
  }
});

test('native-host update.status reads resolvedHome and returns ok:false for failed states; updateStatus detects crashed worker PID; update.autoCheck stays non-blocking on uncached localized notes', async () => {
  const s = sandbox();
  const fetchBefore = globalThis.fetch;
  let hostStop;
  try {
    mkdirSync(s.paths.data, { recursive: true });

    // 1. Dead worker PID in update.lock + preparing > 5s transitions immediately to failed with worker log summary
    const staleAt = Date.now() - 10_000;
    writeFileSync(join(s.paths.data, 'update-state.json'), JSON.stringify({ status: 'preparing', version: newer.version, at: staleAt }));
    writeFileSync(join(s.paths.data, 'update.lock'), JSON.stringify({ pid: 999999999, nonce: 'dead-worker-test' }));
    writeFileSync(join(s.paths.data, 'update-worker.log'), 'Error: Cannot find module ./missing.mjs\n    at moduleJob\n');
    const deadStatus = updateStatus(s.home, older.version);
    assert.equal(deadStatus.status, 'failed');
    assert.equal(deadStatus.version, newer.version);
    assert.match(deadStatus.error || '', /更新进程异常退出/);
    assert.match(deadStatus.error || '', /Cannot find module/);

    // 2. native-host update.status reads resolvedHome and marks failed/rolled-back states with ok:false
    const futureVer = '9.99.2';
    atomicJson(join(s.paths.data, 'update-state.json'), { status: 'failed', version: futureVer, error: '安装包包含无效或重复路径', at: Date.now() });
    atomicJson(join(s.paths.data, 'update-check.json'), {
      checkedAtMs: Date.now(),
      lastClientVersion: '2.36.0',
      dismissedVersion: '',
      latest: {
        status: 'available',
        version: futureVer,
        releaseUrl: `https://github.com/test/project/releases/tag/v${futureVer}`,
        notes: '## 中文更新说明\n- 更新\n\n---\n\n## English Release Notes\n- Update',
        canInstall: true
      }
    });
    const portFile = join(s.root, 'port');
    const origin = 'https://127.0.0.1:5131';
    writeFileSync(portFile, '12351\n');
    writeFileSync(join(s.paths.data, 'settings.json'), JSON.stringify({ enabled: true, language: 'vi', autoCheckUpdates: true }));
    const remoteUrls = [];
    globalThis.fetch = async url => {
      const str = String(url);
      if (str.startsWith('http://127.0.0.1:12351/')) {
        return {
          json: async () => [{ id: 'w1', type: 'page', title: 'Antigravity', url: origin + '/c/a', webSocketDebuggerUrl: 'ws://127.0.0.1:12351/devtools/page/a' }]
        };
      }
      remoteUrls.push(str);
      throw new Error('Unexpected remote fetch: ' + str);
    };

    let receiveEvent, lastReply;
    hostStop = startNativeIntegration({
      portFile,
      dataDir: s.paths.data,
      home: s.home,
      parseSessionData: () => ({}),
      onStatus: () => {},
      discover: async () => [],
      connect: async () => ({
        socket: { addEventListener() {}, close() {} },
        onEvent(cb) { receiveEvent = cb; },
        async send(method, params) {
          if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame' } } };
          if (method === 'Page.addScriptToEvaluateOnNewDocument') return { identifier: 'script' };
          if (method === 'Runtime.evaluate' && params?.expression?.includes('navigator.userAgent')) return { result: { value: { isHub: true } } };
          if (params?.expression?.startsWith('globalThis.__agyPowertoolsReceive?.(')) {
            vm.runInNewContext(params.expression, { __agyPowertoolsReceive: (_id, data) => { lastReply = JSON.parse(JSON.stringify(data)); } });
          }
          return { result: { value: false } };
        }
      })
    });

    await hostStop.ready;
    await receiveEvent({ method: 'Runtime.executionContextCreated', params: { context: { id: 1, origin, auxData: { isDefault: true, frameId: 'frame' } } } });
    await receiveEvent({
      method: 'Runtime.bindingCalled',
      params: {
        name: '__agyPowertoolsHost',
        executionContextId: 1,
        payload: JSON.stringify({ id: 9, method: 'update.status' })
      }
    });

    assert.equal(lastReply?.ok, false);
    assert.equal(lastReply?.status, 'failed');
    assert.equal(lastReply?.version, futureVer);
    assert.equal(lastReply?.error, '安装包包含无效或重复路径');

    // 3. Cached update.autoCheck must NOT synchronously fetch raw.githubusercontent.com for uncached localized notes
    lastReply = null;
    await receiveEvent({
      method: 'Runtime.bindingCalled',
      params: {
        name: '__agyPowertoolsHost',
        executionContextId: 1,
        payload: JSON.stringify({ id: 10, method: 'update.autoCheck', clientVersion: '2.36.0' })
      }
    });
    assert.equal(lastReply?.status, 'available');
    assert.equal(lastReply?.version, futureVer);
    assert.equal(lastReply?.cached, true);
    assert.deepEqual(remoteUrls, [], 'update.autoCheck must not block on remote localized guide fetch');

    // 4. update.localizeNotes remains callable even when Powertools is disabled
    writeFileSync(join(s.paths.data, 'settings.json'), JSON.stringify({ enabled: false, language: 'en' }));
    lastReply = null;
    await receiveEvent({
      method: 'Runtime.bindingCalled',
      params: {
        name: '__agyPowertoolsHost',
        executionContextId: 1,
        payload: JSON.stringify({ id: 11, method: 'update.localizeNotes', version: futureVer, language: 'en' })
      }
    });
    assert.equal(lastReply?.error, undefined);
    assert.equal(lastReply?.notes, '');
  } finally {
    await hostStop?.();
    globalThis.fetch = fetchBefore;
    s.clean();
  }
});
