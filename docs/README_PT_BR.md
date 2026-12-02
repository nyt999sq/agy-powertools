<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Plugin nativo de aprimoramento para o Antigravity 2.0</strong></p>
  <p>Interface multilíngue, estatísticas de contexto e uso, layout compacto, ramificação e edição de sessões, troca entre múltiplas contas, proxy sem TUN e suporte a SSH e WSL2</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <a href="README_DE.md">Deutsch</a> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <strong>Português (BR)</strong> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#capturas-de-tela">Capturas</a> |
    <a href="#recursos">Recursos</a> |
    <a href="#instalação">Instalação</a> |
    <a href="#configuração">Configuração</a> |
    <a href="#registro-de-alterações">Alterações</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Espaço de trabalho do Agy Powertools" width="100%" />
</p>

> Conecta-se ao Antigravity 2.0 pela interface local de depuração e lê os arquivos locais de sessão SQLite e JSONL em modo somente leitura. Não modifica os arquivos de instalação do cliente nem abre páginas web externas.

---

## Capturas de tela

<table>
  <tr>
    <th width="50%">Janela de contexto e velocidade</th>
    <th width="50%">Progresso de tarefas e cota na Visão geral</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="Janela de contexto e estatísticas de velocidade" width="100%" />
      <p>Consulte o uso de contexto, o reaproveitamento de cache e a velocidade de geração ao lado do seletor de modelos, com um halo de cota opcional ao redor do editor.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="Progresso de tarefas e cota na Visão geral" width="100%" />
      <p>Acompanhe etapas de execução em tempo real, a duração de cada etapa e a cota restante por modelo no painel direito Visão geral; clique nos cabeçalhos para recolher cada seção.</p>
    </td>
  </tr>
  <tr>
    <th>Visão geral de uso (claro)</th>
    <th>Visão geral de uso (escuro)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="Visão geral de uso no tema claro" width="100%" />
      <p>Usa por padrão o ciclo de cota semanal atual e exibe solicitações, tokens, taxa de acertos de cache, custo estimado, mapa de calor de 53 semanas e status dos modelos.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="Visão geral de uso no tema escuro" width="100%" />
      <p>Acompanha os temas claro e escuro do cliente e compara a distribuição de tokens, custos, acertos de cache e velocidade entre modelos.</p>
    </td>
  </tr>
  <tr>
    <th>Solicitações e anomalias de cache</th>
    <th>Múltiplas contas e cotas (desativado por padrão)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="Registro de solicitações e anomalias de cache" width="100%" />
      <p>Filtre solicitações por conta, modelo, conversa e status, identificando quedas de cache em intervalos curtos sem falsos positivos em partidas a frio ou compactações.</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="Troca entre múltiplas contas e gerenciamento de cotas" width="100%" />
      <p>Armazena e alterna várias contas do Google localmente usando o chaveiro nativo do sistema operacional, reunindo cotas de 5 horas e semanais em um só lugar.</p>
    </td>
  </tr>
  <tr>
    <th>Idioma e exibição</th>
    <th>Proxy sem TUN (desativado por padrão)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="Configurações de idioma e exibição" width="100%" />
      <p>Escolha entre onze idiomas de interface e configure layout compacto, destaque de balões do usuário e janela do halo de cota.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="Configuração de proxy de aplicativo sem TUN" width="100%" />
      <p>Direciona apenas o Antigravity via HTTP ou SOCKS5 com testes integrados de conectividade, Forçar HTTP/1.1 e verificação de atualizações no próprio app.</p>
    </td>
  </tr>
</table>

---

## Recursos

- **Interface multilíngue**: Traduz painéis do Powertools, menus nativos comuns do Antigravity, caixas de permissão, configurações e iframes de Swarm sem alterar mensagens do chat ou blocos de código.
- **Telemetria de contexto e velocidade**: Adiciona junto ao editor um anel de uso de contexto (com reaproveitamento de cache, contador de compactações e barras de planejador/executor do Orchestrator) e um indicador de velocidade (`tok/s`, TTFT, tempo de modelo vs. ferramentas e custo estimado da sessão), incluindo estatísticas de subagentes.
- **Painel local de uso e solicitações**: Adiciona a página `Powertools` na barra lateral combinando o uso do cliente desktop e da CLI `agy`, com visão geral de uso (mapa de calor de 53 semanas, gráficos de tokens e custos, tabela de modelos), registro por solicitação, detecção de anomalias de cache em intervalos curtos, cópia de erros em um clique, estimativa de cotas e atualização de preços oficiais de API.
- **Layout compacto e atualizações por etapa**: Mantém o tamanho de fonte do cliente enquanto ajusta espaçamento de linha e blocos; exibe resumos curtos de progresso durante execuções com várias ferramentas e os recolhe no cabeçalho de duração ao finalizar.
- **Ramificação de sessões e edição no local**: Crie uma nova conversa ramificada a partir de qualquer resposta ou do menu da conversa preservando todo o histórico (mesmo em conversas com subagentes), ou edite uma mensagem enviada diretamente usando o editor nativo do Antigravity.
- **Troca entre múltiplas contas (desativado por padrão)**: Usa o Gerenciador de Credenciais do Windows, o Acesso às Chaves do macOS ou o Secret Service do Linux para isolar várias contas Google sem tokens em texto simples; acompanhe cotas de 5 horas e semanais, troque pela barra lateral e habilite opcionalmente a troca automática ao esgotar a cota.
- **Proxy de aplicativo sem TUN (desativado por padrão)**: Injeta parâmetros e variáveis de ambiente de proxy apenas no Antigravity ao reiniciar, com testes HTTP CONNECT / SOCKS5, aviso em partida a frio e opção `GODEBUG=http2client=0` para reduzir desconexões `EOF`.
- **Suporte a SSH remoto e WSL2**: Lê métricas de sessões remotas, subagentes e painel em janelas `SSH` usando o OpenSSH local sem instalar nada no servidor; suporta Antigravity no Windows com backend WSL2 em redes NAT e Mirrored, armazenamento híbrido de credenciais e delegação de reinicialização.
- **Menu contextual de arquivos e utilitários**: Clique com o botão direito em links de arquivos ou itens da árvore Arquivos para anexar ao chat, abrir, mostrar na pasta, copiar arquivo ou copiar caminho (incluindo caminhos NAS LAN / SMB no Windows); inclui seções recolhíveis de Progresso de tarefas e Cota na Visão geral, contador de não lidas na barra de título, halo de cota opcional no editor e destaque opcional para balões do usuário.

---

## Recursos inúteis (mas legais)

<p align="center">
  <img src="./images/card-border-beam.webp" alt="Prévia do feixe de luz na borda do editor" width="100%" />
</p>

- **Feixe de luz na borda do editor ao trabalhar (desativado por padrão)**: Inspirado em [border-beam-ios](https://github.com/ismnoiet/border-beam-ios), usa um shader WebGL SDF leve de retângulo arredondado. Percorre o contorno do editor com um feixe fluido e brilho interno suave em velocidade constante enquanto o agente trabalha, desaparecendo até consumo zero de CPU/GPU ao encerrar o turno. Faz transição limpa com o halo de cota quando ambos estão ativos e traz 6 paletas (`Gemini`, `Aurora`, `Multicolorido`, `Neon`, `Destaque`, `Cota`) além do botão **Testar prévia** em Configurações.

---

## Instalação

> Requisitos: ter o Antigravity instalado e aberto ao menos uma vez. Usa o Node.js local `>= 22.13` ou recorre automaticamente ao `agy-node` embutido no Antigravity. Não exige `npm install` nem privilégios de administrador.

### Opção 1: Deixar um agente instalar (recomendado)

Envie este prompt ao Antigravity ou a outro agente local de programação:

> Instale o Agy Powertools a partir de https://github.com/WhiteBr1ck/agy-powertools . Leia primeiro README_EN.md e docs/INSTALL_AGENT.md e execute o instalador unificado do projeto usando o Node.js local ou o runtime embutido do Antigravity. Preserve todos os outros plugins, configurações de conta e histórico de conversas intactos, e não encerre à força o cliente em execução. Verifique a versão instalada ao concluir e avise se for necessário reiniciar o cliente.

Consulte o [Guia de instalação para agentes](./INSTALL_AGENT.md) para detalhes completos.

### Opção 2: Linha de comando

Baixe e extraia o arquivo ZIP mais recente em [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) (ou clone este repositório) e execute:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

A reinstalação preserva suas configurações salvas e não fecha o Antigravity à força. Reinicie o Antigravity quando terminar sua tarefa atual e **Powertools** aparecerá na barra lateral esquerda. No macOS não é criado um inicializador `.app` duplicado: abrir o `Antigravity.app` original reinicia automaticamente uma vez com a flag de depuração quando necessário (com proteção contra ciclos de reinicialização e uma opção em Configurações ou em Plugins -> Powertools para alternar para reinício manual quando quiser).

### Atualizações e desinstalação

- **Atualizações no aplicativo**: Acesse **Powertools -> Configurações -> Sobre -> Verificar atualizações** e clique em **Instalar atualização**. Os pacotes são verificados com SHA-256 e revertidos automaticamente se a inicialização falhar.
- **Desinstalação**: Execute `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) ou `sh ./uninstall.sh` (macOS / Linux / WSL2). Adicione `--keep-settings` para manter suas preferências. O histórico nativo de conversas, as contas e os demais plugins permanecem intocados.

---

## Configuração

Cada opção entra em vigor imediatamente em **Powertools -> Configurações** e é salva automaticamente (**Restaurar padrões** fica na parte inferior).

<details>
<summary><strong>Ver todas as configurações, variáveis de ambiente e caminhos</strong></summary>

### Interface e exibição

| Opção | Padrão | Descrição |
| --- | --- | --- |
| Ativar Powertools | Ativado | Interruptor principal; pausa todas as melhorias de interface mantendo as configurações salvas |
| Idioma | `简体中文` | Escolha um dos onze idiomas de interface |
| Fonte local e peso | Padrão do cliente | Pesquise pelo nome localizado ou da família e clique para aplicar. O peso pode ser ajustado separadamente. Redefinir volta ambos ao padrão. O terminal integrado mantém sua fonte nativa |
| Layout compacto | Ativado | Reduz entrelinha (`1.4`), espaçamento entre blocos e linhas de ferramentas preservando o tamanho de fonte do cliente |
| Destacar balões de mensagens do usuário | Desativado | Adiciona cor de fundo e borda aos balões do usuário (Destaque, 5 predefinições, cor personalizada e controle de intensidade de 10% a 100%) |
| Sempre mostrar estrutura da conversa | Ativado | Mantém a trilha de navegação por turnos visível em conversas com vários turnos |
| Manter Visão geral aberta ao alternar conversas | Ativado | Preserva o estado aberto do painel direito Visão geral entre conversas |
| Conversas por projeto | `Padrão (6)` | Controla quantas conversas visíveis cada projeto exibe na barra lateral (`Padrão (6)`, `1-10` ou `Mostrar tudo`) |
| Arrastar pastas para a barra lateral | Ativado | Cria ou abre projetos ao soltar pastas locais na barra lateral em uma janela local |
| Fixar projetos soltos | Desativado | Fixa automaticamente projetos criados ou abertos ao soltar pastas |
| Feixe de luz nas conversas ativas da barra lateral | Desativado | Desenha um feixe de luz animado nas conversas em execução na barra lateral (acompanha a paleta do editor ou usa paleta própria, permite ocultar o indicador nativo de quatro pontos e testar prévia; muda para âmbar ao aguardar aprovação) |
| Grupo Em execução na barra lateral | Desativado | Fixa uma seção recolhível Em execução no topo da barra lateral com conversas ativas, projetos, subagentes ativos e avisos de aprovação; oculta-se quando inativo |
| Contador de não lidas na barra de tarefas | Ativado | Mostra `(N)` não lidas no título da janela e na barra de tarefas quando conversas em segundo plano terminam |

### Telemetria e progresso

| Opção | Padrão | Descrição |
| --- | --- | --- |
| Período padrão da Visão geral | `Cota semanal atual` | Escolha ciclo de cota semanal, Hoje, 24h, Ontem, Esta semana, Este mês, 30 dias ou Todo o histórico |
| Anel de contexto | Ativado | Exibe o anel de uso de contexto, o detalhamento de cache e as barras por modelo do Orchestrator |
| Velocidade e estatísticas | Ativado | Mostra o indicador de velocidade e abre a telemetria da sessão e o custo estimado |
| Progresso de tarefas | Ativado | Seção recolhível na Visão geral com lista de tarefas, fase em tempo real e duração por etapa |
| Mostrar cota na Visão geral | Desativado | Seção recolhível na Visão geral com as cotas restantes de 5 horas e semanal |
| Resumo rápido na barra de título | Desativado | Adiciona um botão do Powertools no canto superior direito da barra de título para abrir o painel completo de 6 abas sobre o chat atual |
| Halo de cota no editor | Desativado | Desenha a cota restante em sentido horário ao redor do cartão do editor (verde-esmeralda, âmbar ou vermelho) |
| Janela do halo de cota | `Automático (menor)` | Escolha `Automático (menor)`, `Limite semanal` ou `Limite de 5 horas` quando o halo estiver ativado |
| Feixe de luz na borda do editor ao trabalhar | Desativado | Anima um feixe de luz ao redor do editor enquanto trabalha (consumo zero em repouso), com transição limpa junto ao halo de cota, 6 paletas e prévia ao vivo |
| Contexto e telemetria de subagentes | Ativado | Mostra modelo, uso de contexto, tokens, taxa de acertos de cache, velocidade e custo por subagente |
| Duração do turno / Expandir ferramentas | Ativado | Mostra a duração total em turnos concluídos e expande os detalhes das ferramentas ao clicar |
| Telemetria no rodapé do turno | Desativado | Exibe modelo, taxa de acertos de cache, tokens de entrada/saída e custo estimado no rodapé de cada resposta concluída, com detalhamento ao passar o ponteiro |

### Melhorias, contas, proxy e contexto experimental

| Opção | Padrão | Descrição |
| --- | --- | --- |
| Atualizações por etapa | Ativado | Mostra atualizações breves de progresso durante execuções de ferramentas e as recolhe ao concluir |
| Pesquisa e leitura em paralelo | Desativado | Orienta o agente a agrupar pesquisas e leituras de arquivos em um único turno |
| Pesquisa de texto completo no seletor nativo | Ativado | Estende a busca nativa de conversas para pesquisar em mensagens, blocos de código e comandos, indo direto ao turno correspondente |
| Ramificação / Edição de mensagens / Menu de arquivos | Ativado | Ramificação nativa de sessões, edição de mensagens no local e menu contextual local/NAS/árvore Arquivos (com Abrir com dinâmico e salto `#L:C`) |
| Reconhecer comandos SSH colados | Ativado | Extrai `user@host:port` ao colar `ssh -p PORT user@host` em Criar novo projeto -> Host SSH (ignora senhas anexadas) |
| Ativar troca entre múltiplas contas | Desativado | Ativação opcional com aviso de riscos; seletor na barra lateral, visualização em lista/cartões, alternador 5H/semanal e troca automática |
| Proxy de aplicativo (sem TUN) | Desativado | Campos de protocolo/host/porta, testes de conectividade, aviso de partida a frio e Forçar HTTP/1.1 |
| Meta de contexto (Experimental) | `Padrão` | Escolha `Padrão`, `256K`, `500K` ou `1M` (`Padrão` mantém a configuração nativa inalterada) |

### Variáveis de ambiente e caminhos

| Nome / Caminho | Descrição |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Diretório personalizado de dados de usuário do Antigravity para perfis isolados |
| `ANTIGRAVITY_CLI_DATA_DIR` | Diretório personalizado de dados da CLI `agy` (padrão `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | Caminho explícito para `DevToolsActivePort` (também respeita `AGY_BROWSER_ACTIVE_PORT_FILE`) |
| `~/.gemini/config/plugins/agy-powertools/` | Arquivos instalados do plugin e scripts de execução |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Configurações salvas, metadados de contas, amostras de cota e cache de preços |

</details>

---

## Registro de alterações

### v2.20.0-beta.7

**Melhorias Beta e reforço de desempenho**
- `translate` Reforça o tradutor e a tradução de pensamento em streaming: fallback de timeout em lote e restauração de marcadores mistos de largura total/meia (PR #266), proteção contra tempestade de novas tentativas / estabilidade DOM da barra de controle / sincronização LRU ao limpar cache (PR #267), texto original ao passar o mouse no modo substituição (PR #268), gravação atômica assíncrona com debounce / cauda de streaming `useCache: false` com promoção segura / agrupamento gratuito multiparágrafo (PR #269, obrigado a @GavinYeow123) e proteção leve de nomes de arquivos simples e identificadores de código (#270)
- `beta-ai` Desacopla a tradução de resumos de etapas e comandos (`betaActivityTranslate`) em um interruptor independente que funciona no modo manual e mesmo com a tradução de pensamento desativada (#271)
- `proxy` Reforça o pool de túneis proxy HTTPS Keep-Alive, a reutilização de sessões TLS isolada por proxy e a separação de timeouts de conexão e stream (PR #277, obrigado a @Hi-Jiajun)
- `analytics` Adiciona gravações atômicas assíncronas em blocos para os caches de análise (`db-events-cache.json`, `usage-history-cache.json`) com novas tentativas de renomeação no Windows e descarga segura no encerramento (PR #278, obrigado a @Hi-Jiajun)

**Inclui todas as melhorias estáveis da v2.19.8**
- `paste` Suporta colagem de texto simples grande (1-32 MiB) salvo de forma assíncrona como referência de arquivo local com limpeza automática (14 dias / 256 MiB) nos 13 idiomas da interface (PR #265, obrigado a @LeonMinGod)
- `composer` Corrige filtragem de velocidade/telemetria e TTFT abaixo de 1 s em `xxxms`, barras de cache obsoletas anteriores à compactação, anel de erro completo ao exceder a capacidade, `<0.1%` em janelas de 1M, `SpeedIcon` logarítmico, tokens de raciocínio recuados com explicação em 13 idiomas e coordenadas de hover em SVGs com letterbox (PRs #260, #261, #262, obrigado a @GavinYeow123)
- `overview` Corrige gráficos e filtros da Visão geral, estouro de pilha acima de 100k requisições, proteção contra tradução de apelidos e fallbacks de modelo/ID; separa estados semanais `expired` e `unstarted`, adiciona atualização manual direcionada de WAL/pares de pasta, alinha `recorded`/`retryErrors`/`avgTps` entre Visão geral e Saúde e pausa a sondagem do painel a cada 15 s quando oculto ou em outras abas (PRs #273, #274, #276, #275, obrigado a @GavinYeow123)
- `session` Alinha totais de tokens de `telemetry` com SQLite `requests`, remove duplicatas em `errorCount`, inclui durações sem streaming/checkpoints em `modelTimeMs` e mantém cache de preços/câmbio por `mtimeMs:size` (#263, obrigado a @GavinYeow123)
- `accounts` Revalida `stillDepleted()` antes/depois da busca de candidatos e antes de executar a contagem regressiva da troca automática, com fallback `active` para grupo único (PR #259, obrigado a @yulong-ge)
- `sidebar` Reforça o reconhecimento DOM/fiber no acompanhamento de perguntas secundárias `/btw` em múltiplas abas e a limpeza de provedores compartilhados (#272, obrigado a @foreverchen9)

### v2.20.0-beta.6

**Correções específicas do Beta**
- `office` Corrige janelas locais de desktop que reportam `sshKind === 'local'` sendo classificadas incorretamente como SSH remoto na Visualização do Office, na Visualização de HTML local e no Aprimoramento de prompt, e refaz a sondagem do host após recarregar a página; restaura a abertura nativa de links, a sincronização atrasada e a montagem de fallback da Visualização do Office, evitando carregamentos prematuros ao clicar ou passar o mouse em abas que não são do Office (PR #251, obrigado a @we1jia)
- `ui` Corrige cerca de 220px de espaço vertical em branco acima da área de instruções personalizadas do Aprimorador de prompt em Configurações (`.pt-enhance-meta { flex: none }`) e adapta a preservação do esforço salvo do Codex e o aviso de modelo não configurado para o seletor de 3 colunas (PR #255, obrigado a @nyt999sq)

**Inclui todas as melhorias estáveis da v2.19.7**
- `accounts` Adiciona filtro de grupo de cota para acionar a troca automática (`autoSwitchQuotaGroup`: `any` / `active` / `gemini` / `claude`) localizado nos 13 idiomas da interface (#250, obrigado a @Ceasers)
- `quota` Corrige contagem dupla por oscilação/jitter em `segDelta` na estimativa de cota e reforça o recorte de limites de `cycleStartMs` (#253, obrigado a @fanchengliu)
- `sidebar` Mantém o acompanhamento persistente de tarefas `/btw` em segundo plano no grupo Em execução da barra lateral com verificações de status limitadas e expiração (#252, obrigado a @Ceasers); restringe a verificação de turno da Beta AI à conversa atual para que sessões em segundo plano não bloqueiem chats ociosos ou novos (PR #257, obrigado a @nyt999sq)
- `ui` Adiciona uma trilha de fundo sutil em todo o perímetro do halo de cota do compositor e limita o feixe de atividade a cerca de 20fps quando a janela está visível sem foco (#254, obrigado a @axunhiro-source); inicia atalhos diretos do Windows com `windowsHide: false` (#256, obrigado a @sfgawrgarf)
- `subagent` Adiciona fallbacks do Codex para `models_cache.json` e esforço `[desktop]` com TTL degradado de 15s, e sincroniza atualizações ao vivo de `phase` no workspace de subagentes (PR #255, obrigado a @nyt999sq)

### v2.20.0-beta.5

**Desempenho e refinamentos Beta**
- `office` Elimina gargalos da visualização offline do Office: limita a visualização e busca de XLSX às primeiras 256 colunas (evitando explosão de JSON de 82 MB em planilhas esparsas `XFD1000`), adiciona um cache limitado de 30 s para DOCX validados eliminando leituras de disco O(N^2) e recalcular hashes SHA-256 entre blocos, descompacta entradas ZIP de XLSX em uma única passagem, interrompe a reescrita da folha de estilos de 380 linhas a cada pulso de 500 ms e adiciona debounce de busca de 175 ms nas visualizações nativa e Sidecar (#245, obrigado a @GavinYeow123)
- `perf` Seleciona e reforça otimizações seguras da PR #239 (obrigado a @Hi-Jiajun): análise incremental de `transcript.jsonl` por deslocamento de bytes (proteção `fstatSync` contra leitura parcial + limite de cache de 16 MiB) e varredura de títulos no bloco inicial de 64 KB; percentis de TTFT `p50`/`p90`/`last`, separação de anomalias de cache por nível de raciocínio e atualização de `stateValueSig` do TTFT; deltas CDP incrementais `'append'` na tradução do pensamento e tradução gratuita ordenada em 2 vias; cache de configurações de proxy marcado com `ino`/`bigint`; cache negativo de `temperature` com escopo de 30 minutos, `prompt_cache_key` oficial de `api.openai.com`, `maxTokens: 1024` de raciocínio na previsão de intenção e desativação do pensamento do Gemini 2.5 Flash via esforço de raciocínio unificado `#228`
- Inclui todos os recursos estáveis e correções da `v2.19.6` (coluna `TTFT médio` / `Avg TTFT` PR #234, sincronização multidispositivo e pool de cota compartilhada opcional para grupo familiar #237, correções de `agy-node.cmd` e `conhost.exe` no Windows PR #240 / #238, correções de backend/UI/i18n/aprovação automática/proxy PR #241/#242/#243, confiabilidade de MCP de subagentes e watchdog do Codex #244/#247, oclusão do navegador sobre painel de subagentes acoplado #248, limites de busca em transcrições/cache LRU do BD/workspace #245 e endurecimento de segurança de CDP/SSH/redirecionamentos/inicializador #246)

### v2.20.0-beta.4

**Novidades (Pré-lançamento Beta)**
- `subagent` Atualiza o seletor `Modelo de execução` de subagentes para um painel de três colunas de provedor / modelo / nível de pensamento, com suporte à configuração do nível de pensamento em modelos de provedores personalizados nos quatro protocolos (OpenAI / Responses / Anthropic / Gemini), priorizando metadados de capacidade da API e filtrando os níveis disponíveis por família de modelo quando ausentes (#228, obrigado a @huangjinbo)
- `browser` Adiciona em Aprimoramentos de conversa e entrada o alternador desativado por padrão `Visualização de HTML local no navegador integrado (Beta)`, com acessos ao lado da barra de endereços do navegador integrado, no menu de contexto de arquivos `.html` e ao confirmar um caminho local na barra de endereços, exibindo HTML local e recursos do mesmo diretório por uma rota loopback protegida por token aleatório de 128 bits (#233, obrigado a @meruchan0623)
- `stats` Adiciona ao gráfico do velocímetro uma curva de taxa de acerto de cache por solicitação (0%–100%) e leituras de legenda dupla na parte inferior; nomes longos de modelos não sobrepõem mais a numeração, e o gráfico volta automaticamente para uma única curva quando não há dados de cache (PR #230, obrigado a @qimengdunjia)
- `translate` Adiciona a opção compartilhada `Idioma de destino` (padrão `Seguir idioma da interface`) para tradução do pensamento e tradução automática de títulos de novas conversas, permitindo escolher um idioma de destino separado com caches isolados (PR #221, obrigado a @Aegisir)
- `motion` Adiciona no macOS, em Brilho e animações, a opção de limite `Taxa de quadros das animações` (padrão `Seguir a tela`, opções 15 / 24 / 30 / 45 / 60 FPS), limitando de forma unificada as animações de status e a esfera 3D de progresso para reduzir o uso de GPU em telas de alta taxa de atualização (PR #226, obrigado a @F1yingWhite)

**Melhorias e compatibilidade**
- `chat` Absorve melhorias da PR #219: o recolhimento automático de blocos de pensamento da conversa principal e de cartões MCP passa a usar manipuladores React `onClick` sem propagação e pausa a varredura enquanto popovers visíveis estiverem abertos; adiciona a subopção `Momento de recolher` abaixo do recolhimento automático de MCP (padrão `Recolher ao concluir`, opcional `Recolher imediatamente`, preservando sempre cartões aguardando confirmação, com erro ou expandidos manualmente; obrigado a @soaringmz)
- `compat` Ignora de forma uniforme nós `[data-agy-ext-root]` nos MutationObservers e varredores DOM principais (`native-ui` / `native-beta-ai` / `native-i18n`, além de `[translate="no"]` no i18n) para garantir a coexistência segura de extensões complementares da comunidade (obrigado a @holoiallo)
- Inclui todas as alterações estáveis da `v2.19.5` (tailandês e 16 moedas globais PR #232, sincronização conservadora de cota em segundo plano #231 e unificação da tipografia e dos pesos de fonte na página de configurações #225)

### v2.20.0-beta.3

**Novidades (Pré-lançamento Beta)**
- `composer` Insere referências nativas de arquivo ao colar arquivos locais acima de 20 MB do gerenciador de arquivos do sistema operacional, suportando colagem mista de múltiplos arquivos de tamanhos diferentes e preservando o rascunho de destino ao alternar entre conversas, além de excluir caixas de comentário de diff e exibir falhas de desconexão (adaptado e reforçado a partir da PR #211, obrigado a @MayIHaveK)
- `chat` Adiciona dois alternadores desativados por padrão em Aprimoramentos da conversa: `Expandir blocos de pensamento automaticamente` (mantém abertos os blocos de pensamento da conversa principal durante e após a geração, respeitando o recolhimento manual) e `Recolher automaticamente cartões de ferramentas MCP concluídos` (recolhe cartões nativos de ferramentas MCP finalizados sem afetar cartões em execução, aguardando aprovação, com erro ou expandidos manualmente; #218, obrigado a @soaringmz)
- `sidebar` Adiciona em Barra lateral e layout o alternador desativado por padrão `Mostrar data de criação nos títulos da barra lateral`, exibindo um prefixo de data `MM-DD` discreto em algarismos tabulares do mesmo tamanho, ocultando nomes de projeto duplicados em linhas agrupadas ou com subtítulo nativo e acrescentando nomes de projeto truncados apenas em linhas não agrupadas sem subtítulo nativo, mantendo os títulos salvos inalterados (adaptado e refinado a partir da PR #216, obrigado a @xiaojinlucky)

**Correções**
- Inclui todas as correções da `v2.19.4` (fallback para verificação do renderizador ativo quando `/health` expira em atualizações no Windows com confirmação posterior de PID PR #213, correções do instalador e diagnósticos do cofre de credenciais no modo `ConstrainedLanguage` do PowerShell #210, e animação da esfera 3D de progresso com redução de movimento do sistema operacional #215)

### v2.20.0-beta.2

**Novidades (Pré-lançamento Beta)**
- `analytics` Atribui origens do aplicativo desktop (`App`) e da CLI `agy` (`CLI`) em eventos de uso locais, em cache, via SSH e sincronizados; exibe automaticamente filtros de origem e selos nas linhas quando existem registros de CLI, e adiciona o alternador `Mesclar uso do Antigravity CLI` em Telemetria e progresso (ativado por padrão, recalculando pontos de verificação de cota ao alternar; #208, obrigado a @zxc1518343069)
- `accounts` Adiciona um fallback manual por código de autorização OAuth no modal Adicionar conta usando o modo de código de autorização do `authService` nativo, aceitando colagem direta do código ou da URL de callback e restaurando o estado de autenticação ativo ao cancelar (#195, obrigado a @xinjiajuan)
- `beta-ai` Adiciona em Avançado (Beta) o Aprimoramento de prompt no campo de entrada (`Alt+Shift+E`, desativado por padrão) usando provedores personalizados existentes com restauração do rascunho em um clique, reforçado com ocultação de segredos antes do corte em todos os campos, alternador opcional independente para histórico recente, verificações de `.env*` sem distinção de maiúsculas/minúsculas e de links simbólicos limitados, e tratamento SSH fail-closed (adaptado e reforçado a partir da PR #196, obrigado a @nyt999sq)
- `office-preview` Adiciona em Aprimoramentos da conversa a Visualização do Office (Beta) (desativada por padrão) para leitura offline de `.xlsx`, `.csv`, `.tsv` e `.docx` em abas nativas de arquivos e no Sidecar (busca em planilhas, paginação, sumário, zoom e anexar trechos), reforçada com sanitização por lista de permissões em documento inerte fora da tela antes da montagem no DOM, limites duplos de cabeçalho ZIP e de bytes reais descompactados, e validação de raiz do workspace controlada pelo host (adaptado e reforçado a partir da PR #164, obrigado a @we1jia)

**Correções**
- Inclui todas as correções da `v2.19.3` (`sync --disable` e serialização de snapshots #180, rastreamento de cota de modelos sem preço #182, e `waitMs: 0`/`async: true` com proteção para `cwd` omitido em subagentes #183)

### v2.19.5

**Novidades**
- `i18n` Adiciona o tailandês (`ไทย`, 13º idioma da interface), cobrindo menus nativos, página de configurações, contagens regressivas e detecção de omissão na tradução do raciocínio (PR #232, obrigado a @EEMEEMMEEx)
- `pricing` Expande a exibição de taxas de câmbio em tempo real para 16 moedas globais (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`), com formatação automática sem casas decimais para `JPY`/`KRW`/`VND` e compatibilidade com caches `fx-rate.json` antigos (expandido a partir do PR #232, obrigado a @EEMEEMMEEx)

**Correções**
- `quota` Torna mais restrita a política de sincronização de cota em segundo plano: a consulta periódica, a sincronização ao final de cada turno e a abertura normal da Visão geral agora leem apenas o cache local do `language_server` do cliente sem acionar automaticamente `forceRefresh: true` em segundo plano; interrompe a consulta em segundo plano quando os indicadores de cota e a troca automática de conta estão desativados e o painel está fechado; adiciona um intervalo de espera de 30 segundos na atualização manual e de 5 minutos na verificação de troca automática por esgotamento (#231, obrigado a @xCube007)
- `ui` Unifica a hierarquia de tamanho da fonte, peso e altura de linha entre as linhas principais de configurações, títulos de subgavetas, rótulos de controles deslizantes e descrições, evitando que rótulos secundários pareçam mais espessos do que as linhas principais ou apertados no macOS e em outras plataformas (#225, obrigado a @inkcoalw-arch)

### v2.19.4

**Correções**
- `updates` Corrige reversões indevidas nas atualizações internas do aplicativo no Windows quando a verificação `/health` do sidecar candidato excede o tempo limite: recorre à verificação da versão do renderizador ativo, da impressão digital do pacote e do estado saudável via CDP em loopback, confirmando antes e depois da verificação que o mesmo PID e a mesma identidade do sidecar candidato permanecem ativos (adaptado do PR #213 com verificação posterior de PID, obrigado a @xiaojinlucky)
- `windows` Corrige a falha de `install.ps1` / `uninstall.ps1` no modo `ConstrainedLanguage` do PowerShell usando `$env:APPDATA` e `node --version`, e adiciona diagnósticos mascarados além de avisos práticos na interface em `credential-vault` quando `Add-Type` é bloqueado pela política ConstrainedLanguage (#210, obrigado a @Ceasers)
- `progress` Mantém a esfera 3D de progresso de tarefas animada quando ativada mesmo com a redução de movimento do sistema operacional ativa (alinhado ao #174), preservando a pausa automática ao perder o foco ou ocultar a janela (#215, obrigado a @Myoontyee)

### v2.19.3

**Correções**
- `sync` Corrige a execução imediata de sincronização em `scripts/sync.mjs` ao passar `set-dir --disable` ou `add-ssh --disable`; serializa as exportações de snapshots locais no coordenador de sincronização e verifica novamente o sinalizador de ativação e a versão da configuração antes de publicar (#180, obrigado a @csszyft)
- `quota` Deixa de descartar solicitações de modelos sem preço das contagens de tokens, contagens de solicitações e pontos de verificação para que modelos recém-adicionados não acionem detecção falsa de lacuna remota; mantém as estimativas de tokens ativas enquanto pausa a extrapolação em USD até que os preços estejam disponíveis (#182, obrigado a @csszyft)
- `subagent` Suporta `waitMs: 0` e `async: true` em `external_worker_run` para inicialização imediata não bloqueante e verificação de status sob despacho MCP serial, e impede que um `cwd` omitido recorra ao diretório de instalação do plugin (#183, obrigado a @GavinYeow123)

### v2.19.2

**Novidades**
- `updates` Adiciona em **Configurações -> Sobre** os dois canais de atualização "Estável" e "Beta" com comparação de pré-lançamentos SemVer 2.0, isolamento de cache por canal, retorno para "Estável" sem downgrade e selos compactos de Beta
- `progress` Adiciona o subalternador "Mostrar esfera de status 3D" (`progressOrb`) em "Progresso de tarefas" para desativar o canvas da esfera 3D e encerrar seu loop de animação de forma limpa, sem deslocamentos de layout (#205, obrigado a @lkw0831)

**Correções**
- `updates` Recorre automaticamente ao proxy do sistema operacional (Windows/macOS/Linux) quando o proxy sem TUN do Powertools e os proxies de ambiente não estiverem definidos, com fallback automático para conexão direta caso o proxy do sistema esteja inacessível (#203, obrigado a @notsoabstract)
- `sidebar` Corrige os cartões de prévia de resposta ao passar o mouse na barra lateral que ficavam travados abertos ao sair em até 150ms ou sobre alvos fora da linha, adicionando verificações de limites no movimento do ponteiro e limpeza de cartões órfãos (#207, obrigado a @Hibioru421)
- `sidebar` Corrige o problema em que "Ocultar o indicador nativo de quatro pontos" não ocultava o indicador do grupo de monitoramento nem os indicadores das linhas ativas de subtarefas e subagentes (#202, obrigado a @foreverchen9)
- `host` Adiciona impressão digital de conteúdo `bundleHash` à injeção ao vivo para que reinstalações por sobrescrita da mesma versão recarreguem a interface imediatamente sem reiniciar

### v2.19.1

**Novidades**
- `custom-css` Adiciona um editor persistente de CSS personalizado (`custom.css`) opcional (desativado por padrão) com recarregamento instantâneo e assistente de prompts de IA (#184 / PR #187, obrigado a `@csszyft`)
- `subagent` Adiciona botão flutuante "Citar" ao selecionar texto com chips de citação no campo de continuação, grupos nativos recolhíveis de ferramentas, cache LRU de detalhes com 24 itens e botão para limpar concluídos (PR #185, obrigado a `@csszyft`)
- `subagent` Adiciona streaming SSE via API direta nos 4 protocolos com timeouts/tentativas de heartbeat e compactação automática de contexto com catálogo de janelas de contexto por modelo (PR #185, obrigado a `@csszyft`)
- `turn-meta` Exibe o custo de turnos manuais isolados de `/compact` alinhado à direita sob o balão do usuário e filtra gerações vazias, com falha ou 429 para evitar distorções nas estimativas de compactação (PR #190, obrigado a `@csszyft`)
- `updates` Localiza as notas de versão em **Configurações -> Sobre** para todos os 12 idiomas a partir de `docs/README_<LANG>.md` com fallback bilíngue e carregamento sob demanda não bloqueante (PR #198, obrigado a `@nhattuan612`)

**Correções**
- `update` Desacopla a validação de pacotes entre versões (`crossVersion`), exibe erros de atualização em vez de travar em "Baixando...", adiciona `update-worker.log` com falha rápida quando o worker morre e inclui um botão de fechar no banner de download da atualização (#177, #193, #197 / PR #191, obrigado a `@jakero`)
- `subagent` Limita estritamente a visão geral à direita e a barra lateral acoplada de subagentes do Powertools à conversa ativa (ocultando automaticamente ao alternar para sessões vazias, com restauração por conversa e alternador inline "Atual / Todos"), reforça a atribuição concorrente de sessão pai, corrige o recorte dos cantos dos balões do usuário e o estouro horizontal flex, e usa ícones SVG inline para "Citar" e "Pesquisa na web"
- `subagent` Corrige a detecção do shim global `codex.exe` do npm no Windows com dica de ACL da Store MSIX (#176 / PR #186, obrigado a `@GavinYeow123`), remove limites fixos de `maxTokens` com proteção contra raciocínio vazio (PR #178, obrigado a `@csszyft`), preserva `thoughtSignature` do Gemini e `functionCall.id` nativo com marcação explícita `syntheticId` (#181 / PR #194, obrigado a `@BigApple12138`), e permite endpoints `http://` diretos para provedores de IA personalizados (#201)
- `ssh` & `translate` Restaura a exportação ausente `reconnectSshWindow` em `lib/native-client.js` (#170 / PR #171, obrigado a `@qimengdunjia`), `useCache`/`kind: 'title'` em `lib/translator.mjs` e a sincronização de configurações do Sidecar (PR #175, obrigado a `@everlst`)
- `accounts` Reforça a segurança do reinício no Windows (verificações de Junction/reparse-point, validação de recibo, mutex `runSwitchExclusive` e distinção do código Win32 `1168`) e preserva rascunhos não enviados do campo de entrada entre reinícios de troca de conta sem VBScript (#188 / PR #189, obrigado a `@csszyft`)
- `ui` & `i18n` Remove títulos de seção duplicados nas configurações Beta ("Tradução" / "Assistência e agentes"), corrige o corte por flex-shrink nas configurações do QuickPopover, corrige a sobreposição das colunas de data/hora e modelo na tabela "Solicitações" em todos os idiomas (PR #199, obrigado a `@jakero`) e completa as traduções ausentes da interface nativa em todos os 12 idiomas (PR #192, obrigado a `@Assistest`)

### v2.19.0

**Novidades**
- `overview` Adiciona na Visão geral um gráfico de rosca de uso por projeto/workspace e uma lista de mapa de calor de atividade com 28 blocos, alternando entre Tokens, Solicitações e Custo (PR #167, obrigado a `@hankexu`)
- `ssh` Suporta em janelas Linux SSH backup criptografado remoto de múltiplas contas, troca com reconexão e atribuição de uso por janela de solicitação (#170 / PR #171, obrigado a `@qimengdunjia`)
- `sidebar` Adiciona ao grupo fixado "Em execução" retenção opcional de conversas não lidas, altura redimensionável por arrasto ou teclado e prévia de respostas ao passar o mouse (#165 / PR #172, obrigado a `@FlowerOfFire`, `@openai0229`)
- `translate` Adiciona em Avançado a tradução automática opcional para títulos de novas conversas via renomeação local nativa, sem sobrescrever títulos existentes ou editados pelo usuário (PR #175, obrigado a `@everlst`)
- `auto-allow` Adiciona em Estatísticas e chat a aprovação automática opcional de avisos de permissão (desativada por padrão), com escopo configurável e restrição opcional ao modo Turbo (PR #166, obrigado a `@shusfun`)
- `windows` Adiciona nas configurações do Proxy sem TUN um atalho de inicialização direta em etapa única na Área de Trabalho do Windows para aplicar proxy e porta de depuração já na inicialização a frio sem reiniciar (#168, obrigado a `@wuyi-levard`)
- `ui` Refina layouts em janelas estreitas, transições horizontais de conteúdo entre abas, animação unificada de fechamento de popovers e barras de filtro fixas no topo (PR #162, obrigado a `@ChouChiu`)

**Correções**
- `subagent` Alinha o painel acoplado de subagentes ao estilo nativo com cabeçalho minimalista de título e coluna centralizada de 680px, removendo a aba redundante "Subagentes" da barra superior
- `subagent` Corrige a telemetria de janela de contexto dos subagentes lendo em tempo real `last_token_usage` e `model_context_window` do rollout do Codex e somando tokens de cache separados da Anthropic
- `subagent` Evita que subagentes externos de longa duração falhem no limite MCP de 3 minutos por meio de execução desacoplada em segundo plano, retomada com `waitOnly` e watchdog de inatividade
- `quota` Corrige estimativas baixas de cota em contas recém-conectadas já consumidas ao persistir sinalizadores de lacuna remota além de 16 pontos de verificação, flexibilizar a detecção da primeira amostra e priorizar segmentos incrementais locais verificados
- `accounts` Impede que as linhas do popover de contas na barra lateral sejam comprimidas e sobrepostas quando há mais de 3 contas salvas (#173, obrigado a `@onekuta`)
- `tooltip` Garante que os tooltips do rodapé de cada turno sempre fechem ao sair do elemento ou da janela (#169, obrigado a `@Hibioru421`)
- `motion` Mantém ativas as animações de feixe do campo de entrada e da barra lateral explicitamente habilitadas mesmo com o movimento reduzido do sistema ativado (#174, obrigado a `@YttriumWillow`)
- `windows` Ajusta automaticamente o `sidecar.json` instalado para um `node.exe` local em caminho ASCII quando nomes de usuário não ASCII quebram o `agy-node.cmd` do Antigravity (#138, obrigado a `@xyjddd`)

**Desempenho**
- `motion` Pausa a renderização do feixe luminoso do campo de entrada e da esfera 3D de progresso enquanto a janela estiver oculta ou sem foco (PR #162)
- `sidebar` Restringe o escopo de observação do DOM na prévia ao passar o mouse em vez de observar toda a subárvore de `document.body`

### v2.18.0
- **Subagentes (Powertools) (Beta, desativado por padrão)**: Delega tarefas locais de leitura/escrita, testes e revisão no repositório via MCP oficial (`agy-powertools_external`) e uma Skill progressiva para o OpenAI Codex local (detectando automaticamente a CLI independente `codex` e os binários integrados do `Codex Desktop` na Windows Store / macOS, com descoberta dinâmica de modelos preservando maiúsculas/minúsculas e esforço de raciocínio por modelo) ou para provedores personalizados de 4 protocolos, com sobrecarga zero de hooks `PreInvocation`.
- **Painel lateral acoplado nativo, abas e espaço de trabalho em tela cheia**: Adiciona na Visão geral uma seção compacta de `32px` chamada `Subagentes (Powertools)` com anéis de contexto e selos de modelo exatos; clicar abre um painel acoplado integrado à barra de abas nativa do painel auxiliar ou expande para um espaço de trabalho em tela cheia reutilizando Markdown nativo, blocos recolhíveis e balões do usuário para raciocínio, chamadas de ferramentas, diffs de arquivos `+X -Y`, pop-ups de contexto e velocidade, mensagens de continuação e comandos copiáveis para retomar no terminal do Codex.
- **Ferramentas de workspace Direct-API aprimoradas e pesquisa na web nativa por provedor**: Subagentes Direct-API contam com leitura numerada por linha, busca glob/grep, contagem de diff linha a linha com LCS, execução paralela de ferramentas somente leitura, persistência atômica de sessão a cada etapa e pesquisa na web nativa em OpenAI, OpenAI Responses, Anthropic e Gemini com cache automático de fallback.

### v2.17.3
- **Anexar texto colado longo automaticamente como anexo `.txt` nativo (closes #135)**: Adiciona em **Estatísticas e chat -> Aprimoramentos da conversa** a opção **Anexar texto colado longo automaticamente** (desativada por padrão) com limite configurável (`1,000` / `2,000` / `4,000` / `8,000` caracteres); ao ativar, colagens longas de texto simples no campo principal ou de subagentes são convertidas em anexos nativos `pasted-N.txt` armazenados somente no diretório privado `.user_uploaded/` de cada conversa do Antigravity (sem poluir o workspace nem o Git), com fallback automático para a colagem nativa em conteúdos >1 MB, >=5 anexos existentes, colagem de imagens/arquivos ou janelas SSH restritas, além de recuperação completa do texto em caso de falha.
- **Sincronização opcional de uso entre dispositivos e distribuição por dispositivo na Visão geral (integra e reforça PR #140, obrigado a `@oxibys`)**: Adiciona **Sincronização de uso entre dispositivos** (desativada por padrão) em **Sistema** para consolidar estatísticas de requisições e custos de vários dispositivos via pasta compartilhada ou SSH (sem jamais sincronizar o conteúdo dos chats), junto com o gráfico de rosca **Uso por dispositivo** e filtros por dispositivo na Visão geral, selos de dispositivo por requisição e a CLI [scripts/sync.mjs](../scripts/sync.mjs); reforçado com zero E/S e zero varredura SSH quando desativado, `sync.status` assíncrono não bloqueante contra travamentos de SMB/NAS, sanitização por lista de permissões e checagem de caminhos em JSONs remotos, compatibilidade com `retryErrors` e compactações `CHECKPOINT`, escritas atômicas com [atomic-fs.mjs](../lib/atomic-fs.mjs) e paridade nos 12 idiomas.
- **Detecção automática assíncrona de proxy local em um clique (reescrita enxuta inspirada na PR #155, obrigado a `@x1han`)**: Adiciona o módulo leve puramente assíncrono [proxy-detect.mjs](../lib/proxy-detect.mjs), acionado apenas ao clicar em **Detectar automaticamente** em **Contas e proxy -> Proxy de rede**, verificando o proxy do sistema operacional (caminho completo `reg.exe` no Windows, `scutil` no macOS, modo manual `gsettings` no Linux, host WSL2), variáveis de ambiente e 6 portas seguras de proxy (excluindo servidores de desenvolvimento `:8080`/`:8888`) com validação real TLS+HTTPS para evitar falsos positivos; limpa obrigatoriamente `authDraft` ao alternar para um candidato com `host:port` diferente para impedir vazamento de credenciais entre proxies, com localização completa nos 12 idiomas.

### v2.17.2
- **Correção da falha do processo auxiliar por rejeição não tratada na previsão de intenção e compatibilidade com modelos de raciocínio (closes #152)**: Corrige a rejeição não tratada derivada de `.finally()` em [intent-predictor.mjs](../lib/intent-predictor.mjs) que derrubava o processo auxiliar no Node 24 ao cancelar ou ocorrer erro HTTP; aumenta `maxTokens` de `70` para `256`, evita armazenar previsões vazias em cache e remove blocos `<think>`/`<thought>`; torna `temperature` opcional em [ai-provider.mjs](../lib/ai-provider.mjs) com uma nova tentativa automática sem `temperature` em caso de rejeição HTTP 400; fixa o botão manual da tradução do raciocínio no topo de blocos longos para evitar rolagem.
- **Painel Progresso de tarefas redesenhado com leitura nativa em tempo real de `update_steps` (closes #139)**: Analisa `update_steps` de `PLANNER_RESPONSE` em [progress.mjs](../lib/progress.mjs) (suportando strings JSON e arrays, todos os 5 status de etapa, coexistência por carimbo de tempo com `task.md` e continuidade entre turnos de listas inacabadas); [native-panels.js](../lib/native-panels.js) mantém a esfera 3D de partículas limpa sem anel externo, adiciona uma barra de progresso em pílula com 20 pontos e ícones monocromáticos nativos (trocando etapas pausadas inacabadas para `pause` em vez de um spinner congelado) e recolhe rastros recentes de ferramentas no botão inferior `Ferramentas N >` sempre que houver uma lista de etapas.
- **Rastreamento e cálculo de custo de requisições de compactação de contexto `CHECKPOINT` (integra e reforça PR #161, obrigado a `@csszyft`)**: Inclui compactações reais de contexto (`kind: 'compaction'`) nos totais de uso, custo estimado e estimativa de cota em [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs) e [session-parser.mjs](../lib/session-parser.mjs), com resolução verificada de enums de modelo, fallback determinístico pela geração anterior, proteção da velocidade de decodificação `avgTps`, contabilidade alinhada de custo e tokens por turno, selos `.pt-compaction-tag` e tooltips detalhados nos 12 idiomas.
- **Escritas atômicas, reforço de segurança e confiabilidade para atualizador, proxy e macOS**:
  - **Escritas atômicas em disco com arquivos temporários únicos (closes #144)**: Introduz o módulo compartilhado [atomic-fs.mjs](../lib/atomic-fs.mjs) (`${filePath}.${pid}.${uuid}.tmp`, criação exclusiva `wx`, novas tentativas de renomeação no Windows e limpeza em `finally`) em todos os 10 gravadores de configurações e cache para eliminar condições de corrida `ENOENT` entre múltiplos processos auxiliares.
  - **Autenticação fail-closed na interface local do processo auxiliar (closes #146)**: Endurece [sidecar-ui.mjs](../lib/sidecar-ui.mjs) para rejeitar `/api/*` com `401` sempre que `token` estiver ausente ou vazio usando comparação em tempo constante `crypto.timingSafeEqual`.
  - **Fallback para GitHub Web Releases sob limites de taxa em proxies compartilhados (closes #151, integra PR #153, obrigado a `@BlankXP`)**: Alterna automaticamente de limites HTTP 403/429 da API do GitHub para GitHub Web Releases com validação estrita (origem, redirecionamentos e limite de 4 KB para `.sha256`, com suporte a proxy), preserva notas de versão em cache para a mesma versão e localiza erros `RATE_LIMITED` em toda a interface.
  - **Correção do impasse no disjuntor de reinício automático do proxy (closes #141)**: Preserva `lastProxyAutoRelaunchAt` quando a porta de depuração fica pronta, adiciona TTL de decaimento automático de 30 minutos, redefine automaticamente ao alterar o proxy ou reiniciar manualmente e exibe avisos do disjuntor em Configurações.
  - **Correção da detecção incorreta do bundle Electron Helper no macOS (closes #157, integra e amplia PR #158, obrigado a `@xiaozixiaobei`)**: Filtra `Antigravity Helper.app` e pacotes internos de `Contents/Frameworks` tanto em `resolveMacSourceApp` quanto em `resolveAntigravityExecutable`.
- **Polimento de interface e localização em 12 idiomas**:
  - **Inclusão da localização em turco (`tr`), chegando a 12 idiomas de interface suportados (integra e completa PR #142, obrigado a `@brhnshn`)**: Alcança 100% de paridade em todos os 9 pacotes de idioma externos, adiciona detecção de tradução em turco, recompila [lib/calendar-vendor.js](../lib/calendar-vendor.js) com `tr`, adiciona [docs/README_TR.md](README_TR.md) e atualiza as barras de idioma de todos os 12 arquivos README.
  - **Tradução opcional em linha de etapas e resumos de comandos e recarregamento a quente de i18n (integra PR #143, closes #145, integra PR #156; obrigado a `@Hi-Jiajun`, `@oxibys`)**: Adiciona o subinterruptor opcional `betaActivityTranslate` (desativado por padrão) e transporte em lote com custo zero em repouso, proteção de atributos originais e limite de concorrência de IA; completa traduções em 12 idiomas para subagentes, Swarm e avisos de upgrade de plano; recarrega automaticamente `custom-i18n.json` a cada 4 s; e localiza rótulos de fallback em chinês fixos no código para sessões ramificadas.
  - **Microinterações de pop-ups e correções de status**: Seleciona duas microinterações da `PR #149` (obrigado a `@zhangr930103`) — um sparkline de vazão das últimas 14 requisições com mira ao passar o cursor em Estatísticas da sessão e destaque bidirecional entre segmentos e legenda mais barra bicolor de cache de entrada da etapa em Detalhes do contexto; atualiza as barras do pop-up **Cota da conta** para barras retas arredondadas nítidas de 6 px; salva automaticamente intervalos não personalizados escolhidos na Visão geral como período padrão (closes #160); inclui **Side Questions** e subagentes em execução no feixe luminoso da barra lateral mesmo após o encerramento do turno principal (closes #150).

### v2.17.1
- **Indicador de cota no editor com anel duplo concêntrico unificado para exibir simultaneamente os limites de 5 horas e semanal (closes #136, incorpora conceito da PR #137, obrigado a `@CryingCamel`)**: Adiciona `5h + Semanal` em **Configurações -> Estatísticas e chat -> Janela de cota**, reunindo ambos os limites em um único botão com um SVG concêntrico de anel duplo `17x17` no estilo Apple (anel externo = limite de 5 h, anel interno = limite semanal; anéis e valores `94% / 77%` com coloração semântica independente abrindo uma única janela **Cota da conta**; adapta-se automaticamente a um único anel em modelos de pool único e respeita **Cinza discreto**, **Somente ícones** e modo responsivo estreito).
- **Preservação do botão de expansão de subagentes aninhados nas linhas compactas da Visão geral com tooltips de título completo ao passar o cursor (closes #132, baseado na PR #134, obrigado a `@PIGzyj233`)**: Mantém o layout compacto em linha única (`32px`) para subagentes na Visão geral, monta um botão proxy de expansão seguro para React nas linhas pai aninhadas (com fallback `expand_more` e observação em tempo real da contagem de filhos) e anexa tooltips adaptativos ao tema do Powertools a todos os títulos de subagentes para exibir o nome completo sem cortes para a esquerda ao passar o cursor.
- **Controles deslizantes contínuos de velocidade para a Faixa de luz na borda do campo de mensagem durante a geração e o Feixe de luz na borda das conversas em execução na barra lateral (closes #127)**: Adiciona em **Movimento e barra lateral** controles deslizantes contínuos de `0.25x - 2.0x` para ambos os efeitos (padrão `1.0x`, passo de `0.05x`, portáveis na exportação e importação de configurações), com ajuste suave em tempo real sem reiniciar a fase WebGL e prévia sincronizada em Configurações.
- **Correção do loop infinito de novas tentativas no atualizador integrado quando uma nova versão substitui o cache de 12 h (closes #124)**: Retorna metadados estruturados `VERSION_CHANGED` em `update.install` no backend e atualiza `update-check.json` imediatamente; **Sobre**, o aviso flutuante de atualização e o painel auxiliar sincronizam automaticamente para a versão mais recente e exibem o botão **Verificar novamente** em caso de falha na instalação.
- **Correção do inicializador direto do macOS sem resposta e da desconexão de conta no reinício automático em partida a frio (closes #126, closes #128, integra PR #129, obrigado a `@statertly-pixel`)**:
  - Filtra binários Electron Helper (`Antigravity Helper`) de `RECORDED_NODE` / `nodePath` e repara automaticamente na atualização os wrappers `.app` corrompidos gerados anteriormente (#126 / PR #129);
  - Adiciona um prazo de estabilização na partida a frio (`missingPortPolls >= 2`) antes do reinício automático no macOS, encerra primeiro o processo principal de forma limpa e aguarda toda a árvore de processos `.app/Contents/` (incluindo Helpers em `Contents/Frameworks/` e `language_server`) finalizar por completo antes de relançar em instância única, remove `-n` de `/usr/bin/open` e limpa variáveis residuais em `cleanGuiEnv`.
- **Cache incremental persistente em disco para eventos de BD e grande ganho de desempenho nas RPCs de painel e cota (integra e reforça PR #122, obrigado a `@lnb-git`)**: Persiste entradas incrementais indexadas por impressão `.db/-wal` em `plugin_data/agy-powertools/db-events-cache.json`, evitando revarreduras completas desnecessárias no SQLite em `dashboard` e `quota.observe`; reforçado com validação por regex do nome do arquivo de cache, validação e normalização de esquema dos eventos desserializados e gravação imediata em disco quando `force: true`.
- **Inclusão da localização em português do Brasil (`pt-BR`), chegando a 11 idiomas de interface suportados (integra e completa PR #123, obrigado a `@weesrnp`)**: Alcança 100% de paridade na `v2.17.1` em todas as 724 entradas `uiEntries` para `pt-BR`, conecta a tradução e detecção de omissão em português em [lib/translator.mjs](../lib/translator.mjs), recompila [lib/calendar-vendor.js](../lib/calendar-vendor.js) com `ptBR`, adiciona [docs/README_PT_BR.md](README_PT_BR.md) e inclui `Português (BR)` nas barras de idioma de todos os 11 arquivos README.

### v2.17.0
- **Nova 6.ª categoria de Configurações «Avançado» (todos os recursos experimentais de IA vêm desativados por padrão com carregamento sob demanda de zero bytes)**:
  - **Tradução do raciocínio (Beta)**: Inclui de fábrica **Google Tradutor** sem login (fallback em três níveis `translateHtml` + `gtx` + Microsoft Edge passando pelo canal proxy do plugin, pronto para uso sem configuração) e tradução em streaming opcional por meio de modelo de IA personalizado. Atua estritamente dentro dos blocos recolhíveis de raciocínio, preservando blocos de código, código em linha, URLs e identificadores via marcadores; suporta «Somente tradução» ou «Bilíngue», carregamento automático ao entrar na área visível ou «Clique manual», alternância imediata «Original / Traduzido» alinhada à esquerda por bloco, gravação automática no cache de bloco completo ao fim do streaming para reabrir sem recarregar e limpeza automática do cache local `0600` de 7 dias ao desativar.
  - **Previsão de intenção no editor (Beta)**: Gera sugestões de continuação sob demanda quando uma resposta termina e o editor principal está vazio, e em conversas antigas do histórico só dispara ao clicar ou focar o editor vazio com `Tab` (zero chamadas de API ao navegar pela barra lateral). Após `160ms`, exibe em linha avisos dinâmicos traduzidos antes de substituir o placeholder nativo por texto fantasma cinza suave com um selo discreto `Tab` (pressionar `Tab` insere sem enviar; limpar tudo restaura na hora a sugestão em memória do turno atual; digitar, colar, usar IME ou pressionar `Esc` cancela e aborta a requisição em andamento, sem persistência em disco).
  - **«Provedores personalizados» multiprotocolo e «Seleção de modelo» unificada**: Atualiza [proxy.mjs](../lib/proxy.mjs) para suportar POST, JSON e streaming SSE; gerencia múltiplos provedores independentes no arquivo local `0600` `ai-providers.json` (isolado da exportação/importação de configurações). O diálogo «Adicionar provedor» / «Editar provedor» reutiliza o controle segmentado de Preços para os protocolos **Compatível com OpenAI**, **OpenAI Responses**, **Compatível com Anthropic** e **Compatível com Gemini**, com alternância de visibilidade da chave API, obtenção de modelos em um clique com multisseleção pesquisável e teste de conexão; abaixo atribui de forma unificada o **Modelo padrão**, o **Modelo de tradução do raciocínio** e o **Modelo de previsão de intenção**.
- **Indicadores discretos no editor e janela pop-up de cota com barras onduladas MD3 Expressive (closes #115, closes #116)**:
  - Em **Estatísticas e chat**, adiciona **Estilo dos indicadores do editor** (`Semântico` / `Cinza discreto`) e **Somente ícones** (oculta números em linha para um rodapé minimalista estilo Codex no editor principal e nos subagentes), além do tom **Monocromático** para **Halo de cota no editor**.
  - Adiciona o **Indicador de cota no editor** opcional (desativado por padrão) com seletor independente de **Janela de cota** (`Automático (menor)` / `Limite de 5 horas` / `Limite semanal`) vinculado ao grupo de cota do modelo ativo; ao clicar abre a nova janela compacta **Cota da conta** de `268px`, com barras de progresso onduladas **Material 3 Expressive** (traço ativo sinusoidal, folga de 4px, trilha inativa reta e ponto final) e hierarquia tipográfica clara por grupo.
- **Fixar o painel Visão geral em janelas estreitas (closes #114)**: Adiciona **Fixar Visão geral em janelas estreitas** (desativado por padrão) na categoria renomeada **Movimento e barra lateral**, junto com um botão monocromático de alfinete no cabeçalho da Visão geral (contorno quando livre, preenchimento sólido quando fixado) que mantém o painel direito acoplado em janelas estreitas respeitando o recolhimento manual.
- **Aprimoramentos de usabilidade em Configurações e Resumo rápido**:
  - **Resumo rápido na barra de título** e a página de gerenciamento lembram de forma persistente a última aba e categoria de Configurações visitadas ao fechar, reabrir ou trocar de conversa;
  - A segunda aba de Configurações passa a se chamar **Movimento e barra lateral**, e os grupos irregulares de pílulas (mecanismo, exibição e acionamento da tradução, estilo de indicadores, tom do halo e estilo do feixe lateral) são unificados em seletores suspensos organizados;
  - Localização completa nos idiomas de interface suportados para todos os controles novos e frases de carregamento, respaldada por suíte abrangente de testes automatizados.

### v2.16.14
- **Correção da regressão na troca de contas no Windows que reportava `process-list-unavailable` e pulava a restauração de credenciais (closes #120)**: Reescreve `listWindowsCredentialWriters()` em [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) para evitar timeouts da consulta ampla `tasklist /FI USERNAME`, executando primeiro uma varredura rápida sem filtro `tasklist /FO CSV /NH`, ignorando `PID 0` (`System Idle Process`) e consultando de forma restrita por cada `IMAGENAME + USERNAME` correspondente com suporte a mensagens localizadas sem resultados apenas quando existem processos gravadores ativos.
- **Correção de falhas no reinício do proxy em modo WSL2 e loops de divergência `not-applied` (closes #113)**: Sempre copia `relaunch-worker.mjs` para `%TEMP%` no Windows com `cwd` correspondente (evitando travamentos de caminhos 9P UNC acima do limite ACK de 6 s), repassa e valida `--wsl-distro=<distro>` e propaga ou limpa automaticamente em [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) as variáveis de proxy, `AGY_POWERTOOLS_PROXY_SPEC` e `GODEBUG` via entradas unidirecionais `WSLENV` `/u` em tarefas WSL2.
- **Prioridade a runtimes Node 22.5+ com suporte a `node:sqlite` em hosts SSH remotos (integra PR #117, obrigado a `@dubhe`)**: Atualiza [ssh-remote.mjs](../lib/ssh-remote.mjs) para inspecionar `nvm`, `fnm`, `mise`, `asdf`, `volta` e `~/.antigravity-hub-server/bin/agy-node` em busca da versão mais alta do Node compatível com `node:sqlite`, com filtragem ancorada por segmento de versão e segurança sob `set -e`.

### v2.16.13
- **Conversão para CNY migrada para taxas de câmbio ao vivo silenciosas e automáticas (fallback fixo `6.7`, sem campo manual)**: Adiciona `createExchangeRateStore` em [pricing.mjs](../lib/pricing.mjs) para buscar em segundo plano taxas públicas gratuitas de USD para CNY via `createProxyFetcher()` (`open.er-api.com` com fallback em `api.frankfurter.app`, cache local de 24 h e fallback silencioso `6.7` offline), removendo o campo de taxa manual e o aviso de referência em Configurações e Preços.
- **Correção da ausência da telemetria no rodapé do turno e do botão de ramificação `...` no Antigravity 2.35.2 (closes #111)**: Introduz `findResponseActionRow()` percorrendo contêineres ancestrais além de `[data-turn-content]` / `worked-for-collapsible`, desembrulhando wrappers de tooltip de botão único e aplicando detecção escalonada por atributos, ligaduras de ícones, tooltips vinculados e metadados de React fiber, restaurando também o cache `responseDoneCache`.
- **Preservação da largura do pop-up Resumo rápido usando o espaço livre à esquerda em janelas estreitas (closes #110, integra PR #109, obrigado a `@qimengdunjia`)**: Substitui a redução fixa `64vw` de `.pt-qp-pop` pela variável dinâmica `--pt-qp-max-w` para manter o layout amplo de duas colunas em janelas `960px-1468px`, limpando o atributo ao fechar, desativar ou desmontar.
- **Inclusão da localização em vietnamita (`vi`) e `docs/README_VI.md` (integra PR #112, obrigado a `@nhattuan612`)**: Expande o Powertools com paridade completa de `uiEntries`, alinhamento de expressões regulares entre `Worked for` / `Đã xử lý` e links para `Tiếng Việt` nos arquivos README.

### v2.16.12
- **Interface de Configurações reorganizada por categorias com pesquisa global ao vivo**: Reorganiza Configurações em 5 categorias segmentadas no topo junto com um campo de pesquisa global ao vivo; aninha 4 opções secundárias (ocultar indicador de quatro pontos, janela do halo de cota, clicar na duração para expandir ferramentas, fixar projetos arrastados) nos seus cartões principais, remove 3 linhas duplicadas mantendo a persistência, unifica Exportar / Importar / Redefinir em uma linha limpa, enxuga descrições e mantém Sobre visível na base.
- **Novos estilos «Pulsação interna» e «Pulsação externa» para o feixe luminoso ativo da barra lateral**: Adiciona uma borda animada ultrafina de 1 px com 3 pontos de luz que respiram e se deslocam assincronamente em períodos coprimos, fluxo contínuo de matiz para paletas multicoloridas, brilho externo compacto sem cortes, tamanho estável na prévia sem saltos e ajuste de contraste em tema claro/escuro, mantendo «Varredura na borda inferior» como padrão.
- **Inicialização direta híbrida em um passo no macOS (closes #87, closes #101, integra PR #105, obrigado a `@puyialeng233-spec`)**: Traz o motor compartilhado de inicialização com configuração ao vivo [launch-macos.mjs](../scripts/launch-macos.mjs) e controles exclusivos do macOS em Configurações (Criar app de inicialização / Mostrar no Finder / Remover app de inicialização e Copiar comando de inicialização) para gerenciar sob demanda um bundle leve `LSUIElement` em `~/Applications/Antigravity (Powertools).app` com sincronização automática do ícone `.icns` e limpeza via `lsregister -f/-u`.
- **Unidade de tokens, exibição leve em CNY e formatação de duração em horas**:
  - Adiciona **Unidade de tokens** (`K / M / B` internacional com virada para `B` a partir de um bilhão, ou chinês simplificado `万 / 亿` e chinês tradicional `萬 / 億`) na Visão geral, Solicitações, Janela de contexto, Estatísticas da sessão, Subagentes e Rodapé do turno;
  - Adiciona **Moeda de exibição** (`USD $` / `CNY ¥`) sem dependências externas de rede em todas as visões de custo e Preços;
  - Formata durações `>= 1 h` em horas / minutos / segundos (`21h 53m 18s`) nas Estatísticas da sessão e telemetria de subagentes, e em `h:mm:ss` nos relógios de Progresso de tarefas.
- **Polimento visual e correções de interação**: Corrige a abertura indesejada do tooltip do primeiro subagente ao abrir o anel de contexto (exigindo agora foco por teclado `:focus-visible`) e limita os tooltips de subagentes ao nome do subagente; remove tooltips redundantes no orbe e cabeçalho de Progresso de tarefas; retira a linha sem uso «Janela de cache» das Estatísticas da sessão; substitui a ligadura quebrada `stop` nos botões «Parar prévia» por um ícone SVG inline nítido.
- **Confiabilidade do backend e reforço de limites de segurança (absorve seletivamente PR #102, PR #103, PR #105, PR #106; obrigado a `@puyialeng233-spec`)**:
  - Define explicitamente `NODE_USE_ENV_PROXY: "0"` em `sidecar.json` e nos workers de atualização para neutralizar variáveis de proxy herdadas do host;
  - Reconhece `language_server_windows_*.exe` e `agy.exe` no reiniciador do Windows com validação fail-closed do `tasklist`, preserva `ANTIGRAVITY_USER_DATA_DIR` personalizado, aplica checagens fail-closed de e-mail em credenciais, atualiza o parsing JSON no Win32 para `.NET JavaScriptSerializer` e adiciona proteções rígidas de atribuição de cota multiconta e trava contra trocas concorrentes;
  - Adiciona a fase `submitting`, um `requestId` monotônico e `lastUpdateActionAt` em `sidecar-ui.mjs` para eliminar condições de corrida no polling de atualizações;
  - Fixa caminhos raiz com `realpathSync.native` durante todo o ciclo de atualização (defesa `TOCTOU`) e valida todos os caminhos de limpeza e desbloqueio com `assertOwnedPath` em [lifecycle.mjs](../lib/lifecycle.mjs) e [update-manager.mjs](../lib/update-manager.mjs).

<details>
<summary>Ver versões anteriores (v2.16.4 - v2.16.11)</summary>

### v2.16.11
- **Correção de travamento do sidecar com proxies SOCKS5 e maior confiabilidade no reinício do proxy (#93, #64)**: Remove `NODE_USE_ENV_PROXY` (que quebrava o `fetch` do Node com SOCKS5/SOCKS5H), migra [pricing.mjs](../lib/pricing.mjs) para `createProxyFetcher()`, amplia o timeout ACK de reinício no Windows para 6 s limpando `lastRelaunchAt` em falhas, dispara reinício automático quando a configuração externa de proxy muda, torna `configureLaunchers()` não bloqueante e preserva o cooldown de 24 h de bloqueio durante as sondagens da porta de depuração a cada 4 s.
- **Correção de mistura de credenciais na troca entre contas e decodificação do prefixo do chaveiro do macOS (#97, #95)**: Adiciona extração de `refreshHash` com proteção contra colisão, encerra apenas os processos `language_server.exe` do usuário atual antes da restauração dinâmica pós-encerramento e limpeza de `credential-user-scope` (sem deixar o IDE fechado diante de processos elevados ou erros transitórios), adiciona verificação `fromLsAddress` com aviso de autorreparo `switchMismatch` e desembrulha uniformemente o prefixo `go-keyring-base64:` do macOS tanto em JS quanto em C# no Win32.
- **Compatibilidade com pontos de junção NTFS em `.gemini` no Windows e correção do aviso de instalação travado no painel auxiliar (#96, #100)**: Permite links simbólicos ou junções na raiz `.gemini` em `assertOwnedPath` no [lifecycle.mjs](../lib/lifecycle.mjs) mantendo rejeição estrita em subcaminhos, adiciona cópia alternativa entre volumes para `EXDEV`, exibe detalhes de erro de `update.install` em Sobre e redefine o aviso do painel auxiliar quando o status volta de `installing` para `idle`.
- **Correção de pesos de fonte personalizados desiguais e deriva de `font-variation-settings` no `body`**: Introduz uma escala monotônica `--agy-fw-*` em [native-ui.js](../lib/native-ui.js) sobrescrevendo as variáveis Tailwind `--font-weight-*` do host e redefinindo `font-variation-settings: normal` no `body`, direcionando os estilos do painel e do monitor lateral via `--agy-fw-*` (sem impacto quando o peso personalizado está desativado).
- **Correção de falha por corrupção de memória no Node 24 no Windows ao analisar atalhos binários `.lnk`**: Substitui `utf16le.toLowerCase()` em [launcher.mjs](../lib/launcher.mjs) por um scanner de bytes sem alocações (`containsFoldedBytes`) compatível com ASCII e deslocamentos UTF-16LE pares e ímpares.
- **Ampliação do limite de entradas em `custom-i18n.json` e integração de três PRs da comunidade (#94, PR #98, PR #86, PR #83; obrigado a `@mutezebra`, `@Nazumeki`, `@Hi-Jiajun`)**:
  - Eleva o limite por entrada de `custom-i18n.json` de 400 para 2000 caracteres (#94).
  - Suporta navegação `:line[:col]` no final de URLs `file://` em janelas locais e SSH remotas, lidando com caminhos contendo `#`, nomes POSIX literais `:dígito` e índices `:0` inválidos (PR #98).
  - Adota o layout de Configurações ajustado a 12 px sem divisórias duplicadas e atualiza o feixe lateral e sua prévia para um feixe simétrico de 6 cores com desfoque aprimorado no modo claro e sincronização em tempo real do tom `quota` (PR #86).
  - Absorve seletivamente 400 strings estáticas de interface com proteção de títulos `controlOnlyLabels`, correções para o mapeamento de chinês tradicional e tooltips temáticos sensíveis ao contexto na Visão geral (PR #83).

### v2.16.10
- **Correção do desvio do túnel proxy HTTPS ao verificar atualizações (PR #92, #90, obrigado a `@qimengdunjia`)**: Usa um `https.Agent` dedicado para o socket TLS em túnel em vez de `agent: false`, mantém `AbortSignal` durante a leitura do corpo e alinha o timeout RPC de atualização para 18 s.
- **Correção do piscar do IME no Windows durante longas sequências de ferramentas (#89)**: Restringe `composerRingSig` aos campos visíveis dos botões enquanto painéis abertos leem o estado ao vivo.
- **Exportação e importação de configurações pessoais (#88)**: Permite exportar e importar preferências em JSON omitindo credenciais de proxy, contas e segredos, com fallback seguro para fontes ausentes em outro sistema operacional.

### v2.16.9
- **Substituição do reiniciador PowerShell/`.lnk` no Windows por um worker estático de Node.js para eliminar falsos positivos de antivírus/EDR corporativos**: Usa os arquivos estáticos verificados `scripts/relaunch-worker.mjs` e `scripts/relaunch-antigravity.cmd` sem PowerShell, sem geração dinâmica de `.ps1`/`.lnk`, sem `WScript.Shell`, sem execução oculta nem autoexclusão, com pré-filtragem de `.lnk` em Node puro, verificação real de ACK e aviso limpo de reinício manual se bloqueado.
- **Correção de picos irreais de velocidade (`peakTps`) em respostas em buffer**: Reclassifica caudas curtas extremas em buffer (`< 1500 ms`, `< 6 %` de duração, `>= 500` tokens) para velocidade de solicitação completa (inclusive no histórico) e calcula `robustPeakTps` sobre fluxos sustentados com filtro de outliers de Tukey preservando modelos Flash genuinamente rápidos.

### v2.16.8
- **Conversão automática para referência nativa ao soltar arquivos acima de 20 MB no editor (#46)**: Mantém o limite nativo de 20 MB para arquivos comuns e insere arquivos locais maiores que 20 MB como referências nativas sem ler seus bytes, preservando anexos normais em arrastes mistos e isolando a barra lateral e janelas SSH remotas.
- **Proteção de contexto para traduções do menu da barra lateral (integra PR #82, obrigado a `@statertly-pixel`)**: Restringe `Project`, `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles` e `Decorations` a contextos de menu para não alterar títulos de conversas ou projetos com o mesmo nome.

### v2.16.7
- **Localização nativa multilíngue (integra PR #80 em francês, obrigado a `@oxibys`)**: Adiciona francês, japonês, coreano, alemão, espanhol e russo por meio de pacotes modulares sob demanda (`lib/locales/` e RPC `i18n.pack`), junto com guias README traduzidos.
- **Tradução completa do menu Opções de exibição na barra lateral (#79)**: Adiciona `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles`, `Decorations` e `Project` em menus sem afetar nomes de projetos ou blocos de código.
- **Correção definitiva da janela residual do Windows Terminal ao reiniciar no Windows 11 (#61, obrigado a `@poneisme`)**: Inicia `Antigravity.exe` por meio de um salto CUI sem janela (`-LaunchOnly`) com `Start-Process` para eliminar completamente a herança de ConPTY sem disparar falsos positivos de antivírus.

### v2.16.6
- **Correção de linhas de conversa não clicáveis na barra lateral com o feixe luminoso ativo**: Removeu a regra `position: relative` no elemento filho que colapsava o link `position: absolute; inset: 0` do Antigravity, restaurando cliques em toda a linha e botões ao passar o ponteiro.
- **Ajuste de camadas e desvanecimento lateral do feixe luminoso**: Elevou a camada `pointer-events: none` acima da barra de ações ao passar o ponteiro (`z-index: 20`) para evitar cortes retangulares bruscos e adicionou máscaras de desvanecimento esquerda/direita (`.agy-sb-fade`).

### v2.16.5
- **Precisão em cota semanal e estatísticas de uso (#63)**:
  - `lib/quota.mjs`: Evita que leituras zeradas ou regressivas sobrescrevam checkpoints válidos e preserva o progresso medido frente a regressões no histórico local.
  - `lib/dashboard.mjs`: Avalia cada solicitação dentro dos limites semanais do seu próprio grupo de cota (Gemini / Claude / Argon) em vez de compartilhar um único marco inicial.
  - `lib/analytics.mjs`: Salva um arquivo atômico de uso por perfil (retenção de 90 dias, até 20.000 solicitações) para que os totais semanais não caiam quando arquivos `.db` antigos são removidos.
- **Limpeza de interface e traduções de Configurações**: Removeu tooltips redundantes nos anéis de contexto e velocidade (mantendo `aria-label`), simplificou o cartão e cabeçalho de Custo e adicionou 5 textos ausentes de Configurações do Antigravity 2.35.2.
- **PRs da comunidade e melhorias**: Seletor local de fonte e peso (PR #78, obrigado a `@awei84`), feixe luminoso inferior e grupo Em execução na barra lateral (PR #76, obrigado a `@whitzard0421`), arrastar pastas para a barra lateral para criar projetos (PR #73, obrigado a `@niuanhua-ydy`) e telemetria no rodapé de cada turno (PR #65, obrigado a `@wwwsideexiecom-boop`).

### v2.16.4
- **Correção de herança de console ao reiniciar no Windows (#61)** e **gravações de credenciais OAuth grandes no macOS sem expor segredos em `argv` (#75)**.
- **Menor sobrecarga em conversas longas (#62)** com cache de snapshots no sidecar (`{ unchanged: true, stateRev }`) e avanço local de temporizadores.
- **Correção de cooldown e condições de corrida na partida a frio no macOS (#64)**, **atalhos e recuperação de rascunhos na edição no local (#70)**, **prevenção de piscar do esquema alternativo ao trocar de conversa (#74)** e **personalização de traduções (`custom-i18n.json`), comandos slash do 2.35 e detecção de idioma do SO (#68, #69)**.
- **PRs da comunidade**: Recuperação na inicialização antecipada via SSH remoto (PR #67, `@qimengdunjia`), fusão de telemetria da CLI Antigravity e grupo de cota Argon (PR #71, `@zhangyu-ch`) e barra fixa de cabeçalho e filtros na página de gerenciamento (PR #72, `@niuanhua-ydy`).

</details>

Para ver o histórico completo de versões anteriores, consulte o [registro completo de alterações](../README_EN.md#changelog).

---

## Licença e links

- **Licença**: [MIT License](../LICENSE) (calendário de intervalo de datas adaptado de HextaUI com `react-day-picker` e `date-fns`; consulte [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt))
- **Problemas**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (informe sistema operacional, versão do Antigravity e versão do plugin)
- **Comunidade**: [LINUX DO](https://linux.do/)
