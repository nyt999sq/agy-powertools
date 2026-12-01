<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Antigravity 2.0용 네이티브 확장 플러그인</strong></p>
  <p>다국어 UI, 컨텍스트 및 사용량 통계, 컴팩트 레이아웃, 대화 분기 및 편집, 다중 계정 전환, 비-TUN 프록시, SSH 및 WSL2 지원</p>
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
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <strong>한국어</strong> | <a href="README_DE.md">Deutsch</a> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <a href="README_PT_BR.md">Português (BR)</a> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#스크린샷">스크린샷</a> |
    <a href="#주요-기능">주요 기능</a> |
    <a href="#설치">설치</a> |
    <a href="#설정">설정</a> |
    <a href="#변경-이력">변경 이력</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Agy Powertools 작업 공간" width="100%" />
</p>

> 로컬 디버깅 인터페이스를 통해 Antigravity 2.0에 연결하고, 로컬 SQLite 및 JSONL 세션 파일을 읽기 전용 모드로 읽어옵니다. 클라이언트 설치 파일을 수정하거나 외부 웹페이지를 열지 않습니다.

---

## 스크린샷

<table>
  <tr>
    <th width="50%">컨텍스트 창 및 속도 통계</th>
    <th width="50%">개요 작업 진행 및 할당량</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="컨텍스트 창 및 속도 통계" width="100%" />
      <p>모델 선택기 옆에서 컨텍스트 사용량, 캐시 재사용률, 생성 속도를 확인할 수 있으며, 입력창 둘레에 할당량 헤일로를 선택적으로 표시할 수 있습니다.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="개요 작업 진행 및 할당량" width="100%" />
      <p>오른쪽 개요 패널에서 실시간 실행 단계, 단계별 소요 시간, 잔여 모델 할당량을 추적하고 섹션 헤더를 클릭해 접거나 펼칠 수 있습니다.</p>
    </td>
  </tr>
  <tr>
    <th>사용량 개요 (라이트)</th>
    <th>사용량 개요 (다크)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="라이트 테마 사용량 개요" width="100%" />
      <p>기본적으로 현재 주간 할당량 주기를 표시하며, 요청 수, 토큰, 캐시 적중률, 추정 비용, 53주 히트맵, 모델 상태를 한눈에 보여줍니다.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="다크 테마 사용량 개요" width="100%" />
      <p>클라이언트의 라이트 및 다크 테마를 자동으로 따르며, 모델별 토큰 비중, 비용 비중, 캐시 적중률 및 속도를 비교합니다.</p>
    </td>
  </tr>
  <tr>
    <th>요청 기록 및 캐시 이상 감지</th>
    <th>다중 계정 및 할당량 관리 (기본 꺼짐)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="요청 기록 및 캐시 이상 감지" width="100%" />
      <p>계정, 모델, 대화, 상태별로 요청을 필터링하고, 콜드 스타트와 압축을 제외한 단기 간격 캐시 급감을 자동으로 표시합니다.</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="다중 계정 전환 및 할당량 관리" width="100%" />
      <p>OS 기본 키링을 통해 여러 Google 계정을 로컬에 저장하고 전환하며, 5시간 및 주간 할당량을 한곳에서 확인할 수 있습니다.</p>
    </td>
  </tr>
  <tr>
    <th>언어 및 표시 설정</th>
    <th>비-TUN 프록시 (기본 꺼짐)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="언어 및 표시 설정" width="100%" />
      <p>9개 인터페이스 언어 중 선택하고, 컴팩트 레이아웃, 사용자 말풍선 색상, 할당량 헤일로 주기를 설정할 수 있습니다.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="비-TUN 앱 프록시 설정" width="100%" />
      <p>Antigravity만 HTTP 또는 SOCKS5 프록시로 라우팅하며, 내장 연결 테스트, 강제 HTTP/1.1, 앱 내 업데이트 검증을 지원합니다.</p>
    </td>
  </tr>
</table>

---

## 주요 기능

- **다국어 UI**: 대화 본문과 코드 블록은 그대로 유지하면서 Powertools 패널, 주요 Antigravity 메뉴, 권한 대화 상자, 설정 및 Swarm iframe을 현지화합니다.
- **컨텍스트 및 속도 통계**: 입력창 옆에 컨텍스트 사용량 링(캐시 재사용, 압축 횟수, Orchestrator 계획/실행 모델 막대 포함)과 속도 다이얼(`tok/s`, TTFT, 모델 대 도구 소요 시간, 추정 세션 비용)을 추가하며 서브에이전트 통계도 함께 제공합니다.
- **로컬 사용량 및 요청 대시보드**: 데스크톱과 `agy` CLI 사용량을 통합한 `Powertools` 사이드바 페이지를 추가합니다. 사용량 개요(53주 히트맵, 토큰/비용 도넛 차트, 모델 통계 표), 요청별 로그, 단기 간격 캐시 이상 감지, 원클릭 오류 복사, 할당량 추정, 공식 API 요금 새로고침을 포함합니다.
- **컴팩트 레이아웃 및 실시간 단계 업데이트**: 클라이언트 글꼴 크기는 유지하면서 줄 간격과 블록 여백을 조정합니다. 다단계 도구 실행 중 짧은 진행 상황을 보고하고, 완료 후 상단 소요 시간 헤더로 접어 정리합니다.
- **대화 분기 및 인라인 편집**: 모든 응답 또는 대화 메뉴에서 전체 기록(서브에이전트를 사용한 대화 포함)을 유지한 채 새 채팅으로 분기하거나, Antigravity 기본 입력창을 사용해 보낸 메시지를 제자리에서 편집하고 다시 생성할 수 있습니다.
- **다중 계정 전환 (기본 꺼짐)**: Windows 자격 증명 관리자, macOS 키체인 또는 Linux Secret Service를 사용해 평문 토큰 저장 없이 여러 Google 계정을 격리 보관합니다. 사이드바에서 5시간/주간 할당량을 확인하고 전환하며, 할당량 소진 시 자동 전환을 선택적으로 켤 수 있습니다.
- **비-TUN 앱 프록시 (기본 꺼짐)**: 다시 시작 시 Antigravity에만 프록시 인수와 환경 변수를 주입합니다. HTTP CONNECT / SOCKS5 연결 테스트, 콜드 스타트 안내, `EOF` 연결 끊김 완화를 위한 선택적 `GODEBUG=http2client=0` 설정을 지원합니다.
- **SSH 원격 및 WSL2 지원**: 원격 서버에 아무것도 설치하지 않고 로컬 OpenSSH를 통해 데스크톱 `SSH` 창의 원격 세션, 서브에이전트 및 대시보드 통계를 읽어옵니다. NAT 및 Mirrored 네트워킹, 하이브리드 자격 증명 저장소, 재시작 위임을 포함해 내장 WSL2 백엔드가 있는 Windows Antigravity를 지원합니다.
- **파일 컨텍스트 메뉴 및 편의 기능**: 파일 링크나 파일 트리를 우클릭해 채팅에 첨부, 열기, 폴더에서 보기, 파일 복사, 경로 복사(Windows LAN NAS / SMB 경로 포함)를 수행할 수 있습니다. 접기 가능한 개요 작업 진행 및 할당량 패널, 제목 표시줄 읽지 않음 배지, 선택적 입력창 할당량 헤일로 및 사용자 말풍선 색상을 추가합니다.

---

## 쓸모는 없지만 멋진 기능

<p align="center">
  <img src="./images/card-border-beam.webp" alt="작업 중 입력창 테두리 빔 미리보기" width="100%" />
</p>

- **작업 중 입력창 테두리 빔 (기본 꺼짐)**: [border-beam-ios](https://github.com/ismnoiet/border-beam-ios)에서 영감을 받아 경량 둥근 사각형 SDF WebGL 셰이더로 구현했습니다. 에이전트가 작업하는 동안 입력창 둘레를 따라 부드러운 광선과 은은한 내부 빛이 일정한 속도로 흐르며, 턴이 끝나면 유휴 CPU/GPU 사용량 0으로 자연스럽게 사라집니다. 입력창 할당량 헤일로와 함께 켜면 자연스럽게 교차 전환되며, 6가지 색상 팔레트(`Gemini`, `Aurora`, `Colorful`, `Neon`, `Accent`, `Quota`)와 설정 내 실시간 **미리보기** 버튼을 제공합니다.

---

## 설치

> 요구 사항: Antigravity가 설치되어 최소 한 번 이상 실행된 상태여야 합니다. 로컬 Node.js `>= 22.13`을 사용하거나 Antigravity 내장 `agy-node`로 자동 폴백합니다. `npm install`이나 관리자 권한은 필요하지 않습니다.

### 방법 1: 에이전트로 설치 (권장)

Antigravity 또는 다른 로컬 코딩 에이전트에 다음 프롬프트를 보내세요:

> https://github.com/WhiteBr1ck/agy-powertools 에서 Agy Powertools를 설치해 주세요. 먼저 README_EN.md와 docs/INSTALL_AGENT.md를 읽고, 로컬 Node.js 또는 Antigravity 내장 런타임으로 프로젝트의 통합 설치 스크립트를 실행해 주세요. 다른 플러그인, 계정 설정, 대화 기록은 그대로 유지하고 실행 중인 클라이언트를 강제 종료하지 마세요. 설치 후 버전을 확인하고 클라이언트 재시작이 필요한지 알려주세요.

자세한 내용은 [에이전트 설치 가이드](./INSTALL_AGENT.md)를 참고하세요.

### 방법 2: 명령줄 설치

[Releases](https://github.com/WhiteBr1ck/agy-powertools/releases)에서 최신 ZIP을 다운로드해 압축을 풀거나 저장소를 클론한 뒤 아래 명령을 실행하세요:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

다시 설치해도 저장된 설정이 유지되며 Antigravity를 강제 종료하지 않습니다. 현재 작업을 마친 뒤 Antigravity를 다시 시작하면 왼쪽 사이드바에 **Powertools**가 표시됩니다. macOS에서는 중복 `.app` 런처를 만들지 않으며, 원본 `Antigravity.app`을 열면 필요 시 디버그 플래그를 붙여 자동으로 한 번 다시 시작합니다(반복 실행 방지 내장, 설정 또는 플러그인 -> Powertools에서 언제든 수동 재시작으로 전환 가능).

### 업데이트 및 제거

- **앱 내 업데이트**: **Powertools -> 설정 -> 정보 -> 업데이트 확인**으로 이동해 **업데이트 설치**를 클릭합니다. 패키지는 SHA-256으로 검증되며, 시작에 실패하면 이전 버전으로 자동 복원됩니다.
- **제거**: `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1`(Windows) 또는 `sh ./uninstall.sh`(macOS / Linux / WSL2)를 실행합니다. 설정을 유지하려면 `--keep-settings` 옵션을 추가하세요. 기본 대화 기록, 계정, 다른 플러그인은 건드리지 않습니다.

---

## 설정

모든 설정은 **Powertools -> 설정**에서 즉시 적용되며 자동 저장됩니다(하단에 **기본값 복원** 버튼이 있습니다).

<details>
<summary><strong>모든 설정, 환경 변수 및 경로 펼치기</strong></summary>

### 인터페이스 및 표시

| 설정 | 기본값 | 설명 |
| --- | --- | --- |
| Powertools 사용 | 켜짐 | 전체 스위치로, 저장된 설정을 유지한 채 모든 UI 확장을 일시 중지할 수 있습니다 |
| 언어 | OS 로케일 | 9개 인터페이스 언어 중 하나를 선택합니다 |
| 로컬 글꼴 및 굵기 | 클라이언트 기본값 | 현지화 이름 또는 패밀리 이름으로 검색해 적용합니다. 굵기는 별도 설정할 수 있으며 재설정 시 둘 다 기본값으로 복원됩니다. 내장 터미널은 클라이언트 글꼴을 유지합니다 |
| 컴팩트 레이아웃 | 켜짐 | 클라이언트 글꼴 크기를 유지하면서 줄 높이(`1.4`), 블록 간격, 도구 행 높이를 줄입니다 |
| 사용자 메시지 말풍선 색상 | 꺼짐 | 사용자 메시지에 배경 색상과 얇은 테두리를 추가합니다(강조 색상, 5가지 프리셋, 사용자 지정 색상, 10%-100% 혼합 강도 슬라이더) |
| 대화 목차 항상 표시 | 켜짐 | 여러 턴 대화에서 왼쪽 턴 이동 레일을 항상 표시합니다 |
| 대화 전환 시 개요 유지 | 켜짐 | 대화를 전환해도 오른쪽 개요 패널의 열림 상태를 유지합니다 |
| 프로젝트당 표시 대화 수 | `기본값 (6)` | 사이드바에서 프로젝트당 표시할 대화 수를 제어합니다(`기본값 (6)`, `1-10`, 또는 `모두 표시`) |
| 사이드바에 폴더 드롭 | 켜짐 | 로컬 창에서 폴더를 사이드바에 드롭해 프로젝트를 만들거나 엽니다 |
| 드롭한 프로젝트 자동 고정 | 꺼짐 | 폴더 드롭으로 생성하거나 연 프로젝트를 상단에 자동 고정합니다 |
| 사이드바 실행 중 테두리 빔 | 꺼짐 | 실행 중인 사이드바 대화 항목에 테두리 빔 효과를 표시합니다(기본적으로 입력창 팔레트 따름 또는 별도 선택, 기본 4점 스피너 숨기기 및 실시간 미리보기 지원, 승인 대기 시 호박색 표시) |
| 사이드바 실행 중 대화 그룹 | 꺼짐 | 실행 중인 모든 대화, 프로젝트, 활성 서브에이전트, 확인 대기 알림을 사이드바 상단에 고정 표시하며 유휴 시 자동으로 숨깁니다 |
| 작업 표시줄 읽지 않음 배지 | 켜짐 | 백그라운드 대화가 완료되면 창 및 작업 표시줄 제목에 `(N)` 읽지 않음 수를 표시합니다 |

### 통계 및 진행 상태

| 설정 | 기본값 | 설명 |
| --- | --- | --- |
| 개요 기본 기간 | `현재 주간 할당량` | 주간 할당량 주기, 오늘, 최근 24시간, 어제, 이번 주, 이번 달, 최근 30일 또는 전체 기간 중 선택합니다 |
| 컨텍스트 링 | 켜짐 | 컨텍스트 사용량 링, 캐시 재사용 세부 내역 및 Orchestrator 모델별 막대를 표시합니다 |
| 속도 및 통계 | 켜짐 | 속도 다이얼을 표시하고 클릭 시 세션 통계 및 추정 비용을 엽니다 |
| 작업 진행 | 켜짐 | 체크리스트 진행률, 실시간 단계 및 단계별 소요 시간을 접기 가능한 개요 섹션에 표시합니다 |
| 개요에 할당량 표시 | 꺼짐 | 5시간 및 주간 잔여 할당량을 접기 가능한 개요 섹션에 표시합니다 |
| 제목 표시줄 빠른 개요 | 꺼짐 | 오른쪽 상단 제목 표시줄에 Powertools 트리거를 추가해 현재 대화 위에서 6개 탭 팝오버를 엽니다 |
| 입력창 할당량 헤일로 | 꺼짐 | 입력창 카드 둘레에 잔여 할당량을 시계 방향으로 표시합니다(에메랄드, 호박색, 빨강) |
| 할당량 헤일로 주기 | `자동 (낮은 항목)` | 헤일로 활성화 시 `자동 (낮은 항목)`, `주간 한도`, `5시간 한도` 중 선택합니다 |
| 작업 중 입력창 테두리 빔 | 꺼짐 | 작업 중 입력창 둘레에 부드러운 테두리 빔을 애니메이션으로 표시합니다(유휴 시 비용 0, 할당량 헤일로와 자연스럽게 전환, 6가지 팔레트 및 실시간 미리보기) |
| 서브에이전트 컨텍스트 및 통계 | 켜짐 | 서브에이전트별 모델, 컨텍스트 사용량, 토큰, 캐시 적중률, 속도 및 비용을 표시합니다 |
| 턴 소요 시간 / 도구 펼치기 | 켜짐 | 완료된 턴 상단에 총 소요 시간을 표시하고 클릭 시 도구 세부 내역을 펼칩니다 |
| 턴 하단 통계 | 꺼짐 | 완료된 응답 하단에 턴별 모델, 캐시 적중률, 입력/출력 토큰, 추정 비용을 표시하며 마우스를 올리면 전체 세부 내역을 보여줍니다 |

### 대화 향상, 계정, 프록시 및 실험적 컨텍스트

| 설정 | 기본값 | 설명 |
| --- | --- | --- |
| 단계별 진행 보고 | 켜짐 | 도구 실행 중 짧은 진행 상황을 보고하고 완료 시 접습니다 |
| 병렬 검색 및 읽기 | 꺼짐 | 한 턴 안에서 파일 검색과 읽기를 일괄 처리하도록 에이전트를 안내합니다 |
| 기본 검색창 전체 텍스트 검색 | 켜짐 | 기본 대화 검색 모달을 확장해 메시지 본문, 코드 블록, 터미널 명령을 검색하고 일치하는 턴으로 바로 이동합니다 |
| 대화 분기 / 메시지 편집 / 파일 메뉴 | 켜짐 | 네이티브 대화 분기, 인라인 메시지 편집 및 로컬/NAS/파일 트리 컨텍스트 메뉴(설치된 앱으로 열기 및 `#L:C` 줄 이동 포함)를 제공합니다 |
| 붙여넣은 SSH 명령 인식 | 켜짐 | 새 프로젝트 -> SSH Host에 `ssh -p PORT user@host`를 붙여넣으면 `user@host:port`를 자동 추출합니다(붙여넣은 비밀번호는 무시) |
| 다중 계정 전환 사용 | 꺼짐 | 위험 안내 확인 후 활성화; 사이드바 전환기, 목록/카드 보기, 5시간/주간 전환 및 자동 전환을 제공합니다 |
| 앱 전용 프록시 (비-TUN) | 꺼짐 | 프로토콜/호스트/포트 설정, 연결 테스트, 콜드 스타트 안내 및 강제 HTTP/1.1을 제공합니다 |
| 컨텍스트 목표 (실험적) | `기본값` | `기본값`, `256K`, `500K`, `1M` 중 선택합니다(`기본값`은 클라이언트 기본 설정을 변경하지 않음) |

### 환경 변수 및 경로

| 이름 / 경로 | 설명 |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | 격리된 프로필을 위한 사용자 지정 Antigravity 사용자 데이터 디렉터리 |
| `ANTIGRAVITY_CLI_DATA_DIR` | 사용자 지정 `agy` CLI 데이터 디렉터리 (기본값: `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | `DevToolsActivePort`의 명시적 경로 (`AGY_BROWSER_ACTIVE_PORT_FILE`도 지원) |
| `~/.gemini/config/plugins/agy-powertools/` | 설치된 플러그인 파일 및 런타임 스크립트 |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | 저장된 설정, 계정 메타데이터, 할당량 샘플 및 요금 캐시 |

</details>

---

## 변경 이력

### v2.20.0-beta.3

**새 기능 (Beta 사전 릴리스)**
- `composer` OS 파일 관리자에서 20 MB를 초과하는 로컬 파일을 붙여넣을 때도 네이티브 파일 참조를 자동 삽입하며, 크기가 섞인 다중 파일 붙여넣기와 첨부 업로드 중 대화 전환 시 원래 초안 귀속 유지를 지원하고, diff 댓글 입력란을 제외하며 연결 끊김 오류 안내를 보강 (PR #211 기반 적용 및 경계 강화, @MayIHaveK 감사)
- `chat` 대화 향상에 기본 꺼짐 토글 두 개를 추가: `기본 대화 사고 블록 자동 펼치기`(생성 중과 완료 후에도 펼침 상태를 유지하며 수동 접기를 존중)와 `완료된 MCP 도구 카드 자동 접기`(실행 중, 승인 대기, 오류 또는 수동으로 펼친 카드는 건드리지 않고 완료된 모든 네이티브 MCP 도구 카드를 자동 접기; #218, @soaringmz 감사)
- `sidebar` 사이드바 및 레이아웃에 기본 꺼짐 `사이드바 제목에 생성 날짜 표시` 토글을 추가하여 제목 앞에 동일 크기의 은은한 고정폭 숫자 `MM-DD` 생성 날짜를 표시하고, 프로젝트 그룹이나 네이티브 부제가 있는 행에서는 중복 프로젝트명을 자동으로 숨기며, 그룹과 부제가 모두 없는 단독 행에만 말줄임 처리된 프로젝트명을 덧붙이되 저장된 원래 제목은 변경하지 않음 (PR #216 기반 시각 및 중복 제거 조정, @xiaojinlucky 감사)

**버그 수정**
- `v2.19.4`의 모든 수정 사항 포함 (Windows 업데이트 `/health` 시간 초과 시 실행 중 렌더러 검증 폴백 및 검증 후 PID 확인 PR #213, PowerShell `ConstrainedLanguage` 설치 수정 및 자격 증명 보관소 진단 #210, OS 동작 줄이기 설정 시 3D 진행 구체 애니메이션 유지 #215)

### v2.20.0-beta.2

**새 기능 (Beta 사전 릴리스)**
- `analytics` 로컬, 캐시, SSH 및 동기화된 사용 이벤트 전반에 데스크톱(`App`)과 `agy` CLI(`CLI`) 출처를 기록하고, CLI 기록이 있을 때 출처 필터와 행 배지를 자동 표시하며, 통계 및 진행 상태에 `Antigravity CLI 사용량 합산` 토글을 추가 (기본 켜짐, 전환 시 할당량 체크포인트 재계산; #208, @zxc1518343069 감사)
- `accounts` 계정 추가 모달에 네이티브 `authService` 인증 코드 모드를 활용한 수동 OAuth 인증 코드 폴백을 추가하여 코드 또는 콜백 URL 붙여넣기와 취소 시 기존 인증 상태 복원을 지원 (#195, @xinjiajuan 감사)
- `beta-ai` 고급 (Beta)에 기존 사용자 지정 제공자를 사용해 초안을 제자리에서 다듬고 원클릭 복원을 지원하는 선택형 입력창 프롬프트 개선(`Alt+Shift+E`, 기본 꺼짐)을 추가하고, 전 필드 자르기 전 민감 정보 마스킹, 독립적인 기본 꺼짐 최근 대화 기록 토글, 대소문자 구분 없는 `.env*` 및 제한된 심볼릭 링크 검사, fail-closed SSH 처리로 보안을 강화 (PR #196 기반 적용 및 보안 강화, @nyt999sq 감사)
- `office-preview` 대화 향상에 네이티브 파일 탭과 Sidecar에서 `.xlsx`, `.csv`, `.tsv`, `.docx`를 오프라인으로 열람할 수 있는 선택형 Office 문서 미리보기 (Beta)(기본 꺼짐)를 추가하고(시트 검색, 페이지 이동, 개요, 확대/축소, 발췌 첨부 지원), DOM 마운트 전 비활성 오프스크린 허용 목록 정화, ZIP 이중 헤더 및 실제 압축 해제 바이트 한도, 호스트 측 작업 공간 루트 검증으로 보안을 강화 (PR #164 기반 적용 및 보안 강화, @we1jia 감사)

**버그 수정**
- `v2.19.3`의 모든 수정 사항 포함 (`sync --disable` 및 스냅샷 직렬화 #180, 가격 미책정 모델 할당량 추적 #182, 서브에이전트 `waitMs: 0`/`async: true` 및 `cwd` 생략 보호 #183)

### v2.19.4

**버그 수정**
- `updates` Windows 앱 내 업데이트 중 후보 Sidecar `/health` 확인이 시간 초과될 때 잘못 롤백되는 문제를 수정하고, 시간 초과 시 루프백 CDP를 통해 실행 중인 렌더러 버전, 번들 지문 및 정상 상태를 검증하며 검증 전후로 동일한 후보 Sidecar PID와 식별자가 유지되는지 확인 (PR #213 반영 및 검증 후 PID 확인 추가, @xiaojinlucky 감사)
- `windows` `$env:APPDATA`와 `node --version`을 사용하여 PowerShell `ConstrainedLanguage` 모드에서 `install.ps1` / `uninstall.ps1`이 실패하는 문제를 수정하고, ConstrainedLanguage 정책으로 `Add-Type`이 차단될 때 `credential-vault`에서 마스킹된 진단 로그와 대응 가능한 UI 안내를 제공 (#210, @Ceasers 감사)
- `progress` OS 동작 줄이기 설정(`prefers-reduced-motion`)이 활성화된 경우에도 3D 작업 진행 구체 옵션이 켜져 있으면 애니메이션을 유지하고(#174와 동일), 창 포커스 해제 또는 숨김 시 자동 일시 중지 동작은 그대로 유지 (#215, @Myoontyee 감사)

### v2.19.3

**버그 수정**
- `sync` `scripts/sync.mjs`에서 `set-dir --disable` 또는 `add-ssh --disable` 전달 시 즉시 동기화가 실행되던 문제를 수정하고, 동기화 코디네이터에서 로컬 스냅샷 내보내기를 직렬화하며 게시 전 활성화 플래그와 설정 버전을 재확인 (#180, @csszyft 감사)
- `quota` 가격 미책정 모델 요청이 토큰 수, 요청 수 및 체크포인트에서 누락되어 새로 추가된 모델이 잘못된 원격 격차 감지를 유발하던 문제를 수정하고, 요금 정보가 제공될 때까지 USD 추정을 일시 중지하면서 토큰 추정치는 활성 상태로 유지 (#182, @csszyft 감사)
- `subagent` 직렬 MCP 디스패치 환경에서 즉시 비차단 실행 및 상태 확인을 할 수 있도록 `external_worker_run`에 `waitMs: 0` 및 `async: true` 지원을 추가하고, `cwd` 생략 시 플러그인 설치 디렉터리로 폴백하지 않도록 수정 (#183, @GavinYeow123 감사)

### v2.19.2

**새 기능**
- `updates` **설정 -> 정보**에 「안정 버전 (Stable)」 / 「베타 버전 (Beta)」 이중 업데이트 채널을 추가하고, SemVer 2.0 사전 릴리스 비교, 채널별 캐시 격리, 안정 버전 전환 시 다운그레이드 방지 및 간결한 Beta 배지를 지원
- `progress` 「작업 진행」 아래에 「3D 상태 구체 표시」(`progressOrb`) 하위 토글을 추가하여 레이아웃 이동 없이 3D 구체 캔버스를 비활성화하고 애니메이션 루프를 깔끔하게 중지 (#205, @lkw0831 감사)

**버그 수정**
- `updates` Powertools 비-TUN 프록시와 환경 변수 프록시가 모두 설정되지 않은 경우 OS 시스템 프록시(Windows/macOS/Linux)로 자동 폴백하며, 시스템 프록시에 연결할 수 없을 때는 직접 연결로 자동 폴백 (#203, @notsoabstract 감사)
- `sidebar` 150ms 이내에 커서를 벗어나거나 행이 아닌 대상 위로 이동할 때 사이드바 호버 응답 미리보기 카드가 열린 채 멈추는 문제를 수정하고, 포인터 이동 경계 가드와 고아 카드 정리를 추가 (#207, @Hibioru421 감사)
- `sidebar` 「기본 4점 스피너 숨기기」가 모니터링 그룹 스피너와 실행 중인 하위 작업/서브에이전트 행의 스피너를 숨기지 못하던 문제를 수정 (#202, @foreverchen9 감사)
- `host` 실시간 주입에 `bundleHash` 콘텐츠 지문 검증을 추가하여 동일 버전 덮어쓰기 설치 시 재시작 없이 UI를 즉시 핫 리로드

### v2.19.1

**새 기능**
- `custom-css` 기본 꺼짐 선택형으로 영구 저장 및 핫 리로드를 지원하는 사용자 지정 CSS 편집기(`custom.css`)와 AI 프롬프트 도우미를 추가 (#184 / PR #187, `@csszyft` 감사)
- `subagent` 텍스트 선택 시 표시되는 플로팅「인용」버튼과 후속 입력창 인용 칩, 네이티브 접이식 도구 그룹, 24개 항목 LRU 상세 캐시 및 완료 항목 정리 버튼을 추가 (PR #185, `@csszyft` 감사)
- `subagent` 하트비트 타임아웃과 재시도를 지원하는 4대 프로토콜 Direct-API SSE 스트리밍 및 모델 컨텍스트 창 카탈로그 기반 자동 컨텍스트 압축을 추가 (PR #185, `@csszyft` 감사)
- `turn-meta` 단독 수동 `/compact` 턴 비용을 사용자 말풍선 아래 오른쪽 정렬로 표시하고 빈 응답, 실패, 429 생성 기록을 걸러내어 압축 추정치 왜곡을 방지 (PR #190, `@csszyft` 감사)
- `updates` **설정 -> 정보**의 릴리스 노트를 `docs/README_<LANG>.md`에서 전체 12개 언어로 현지화하고 이중 언어 폴백 및 비차단 지연 로딩을 지원 (PR #198, `@nhattuan612` 감사)

**버그 수정**
- `update` 버전 간 패키지 검증(`crossVersion`)을 분리하고「다운로드 중...」상태에서 멈추는 대신 업데이트 오류를 직접 표시하며, `update-worker.log` 및 워커 비정상 종료 시 빠른 실패 처리와 다운로드 배너 닫기 버튼을 추가 (#177, #193, #197 / PR #191, `@jakero` 감사)
- `subagent` 오른쪽 Powertools 서브에이전트 개요와 도킹 사이드바를 현재 활성 대화로 엄격히 제한(빈 세션 전환 시 자동 숨김, 대화별 상태 복원 및 인라인「현재 / 전체」전환 지원)하고, 동시 상위 세션 귀속 판별을 강화하며, 사용자 말풍선 모서리 잘림과 Flex 가로 넘침을 수정하고「인용」및「웹 검색」에 인라인 SVG 아이콘을 적용
- `subagent` Windows npm 전역 `codex.exe` 심(shim) 감지를 수정하고 Store MSIX ACL 안내를 추가(#176 / PR #186, `@GavinYeow123` 감사), 하드코딩된 `maxTokens` 상한을 제거하고 빈 추론 보호를 적용(PR #178, `@csszyft` 감사), Gemini `thoughtSignature`와 네이티브 `functionCall.id`를 명시적 `syntheticId` 태그와 함께 보존(#181 / PR #194, `@BigApple12138` 감사), 그리고 직접 `http://` 사용자 지정 AI 제공자 엔드포인트를 허용 (#201)
- `ssh` & `translate` `lib/native-client.js`에서 누락된 `reconnectSshWindow` 내보내기(#170 / PR #171, `@qimengdunjia` 감사), `lib/translator.mjs`의 `useCache`/`kind: 'title'`, 그리고 Sidecar 설정 동기화를 복원 (PR #175, `@everlst` 감사)
- `accounts` Windows 재시작 보안을 강화(Junction/재분석 지점 검사, 영수증 검증, `runSwitchExclusive` 뮤텍스, Win32 `1168` 오류 구분)하고 VBScript 없이 계정 전환 재시작 후에도 미전송 입력창 초안을 보존 (#188 / PR #189, `@csszyft` 감사)
- `ui` & `i18n` Beta 설정의 중복 섹션 제목(「번역」/「지원 및 에이전트」)을 제거하고, QuickPopover 설정의 flex-shrink 잘림 및 모든 언어의「요청」표에서 타임스탬프 열과 모델 열 겹침 문제를 수정(PR #199, `@jakero` 감사)했으며, 전체 12개 언어에서 누락된 네이티브 UI 번역을 보완 (PR #192, `@Assistest` 감사)

### v2.19.0

**새 기능**
- `overview` 개요에 프로젝트/작업 공간별 사용량 도넛 차트와 28칸 활동 히트맵 목록을 추가하고 토큰, 요청 수, 비용 지표 전환을 지원 (PR #167, `@hankexu` 감사)
- `ssh` Linux SSH 창에서 원격 다중 계정 자격 증명 암호화 백업, 재연결 포함 계정 전환 및 요청 시간대별 사용량 귀속 집계를 지원 (#170 / PR #171, `@qimengdunjia` 감사)
- `sidebar` 사이드바 상단 고정「실행 중」모니터링 그룹에 읽지 않은 대화 선택 유지, 드래그/키보드 높이 조절 및 호버 응답 미리보기를 추가 (#165 / PR #172, `@FlowerOfFire`, `@openai0229` 감사)
- `translate` 고급 설정에 선택형「새 대화 제목 자동 번역」을 추가해 기존 또는 수동 편집 제목을 덮어쓰지 않고 로컬 네이티브 API로 새 대화 이름을 변경 (PR #175, `@everlst` 감사)
- `auto-allow` 통계 및 채팅에 기본 꺼짐「권한 승인 프롬프트 자동 허용」을 추가하고 허용 범위 및 Turbo 전용 제한 옵션을 지원 (PR #166, `@shusfun` 감사)
- `windows` 비-TUN 프록시 설정에 원스텝 Windows 바탕 화면 바로 실행 바로 가기를 추가해 콜드 스타트 시 재시작 없이 프록시와 디버그 포트를 즉시 적용 (#168, `@wuyi-levard` 감사)
- `ui` 좁은 창 레이아웃, 탭 콘텐츠 가로 슬라이드 전환, 통합 팝오버 닫힘 모션 및 상단 고정 필터 바를 개선 (PR #162, `@ChouChiu` 감사)

**버그 수정**
- `subagent` 도킹된 서브에이전트 창을 제목 중심의 간결한 헤더와 가운데 정렬 680px 열로 네이티브 스타일에 맞추고 상단 표시줄의 중복「서브에이전트」탭을 제거
- `subagent` Codex rollout의 `last_token_usage` 및 `model_context_window`를 실시간으로 읽고 분리된 Anthropic 캐시 토큰을 합산해 서브에이전트 컨텍스트 창 오차를 수정
- `subagent` 백그라운드 분리 실행, `waitOnly` 이어받기 대기 및 비활성 감시 워치독을 도입해 장시간 외부 서브에이전트가 3분 MCP 제한에서 중단되는 문제를 수정
- `quota` 이미 소진된 계정에 새 환경으로 로그인할 때 할당량이 과소 추정되는 문제를 수정: 16개 체크포인트 이후에도 원격 소진 격차 플래그를 유지하고 첫 샘플 판정을 완화하며 검증된 로컬 증분 구간을 우선 반영
- `accounts` 저장된 계정이 3개를 초과할 때 사이드바 계정 팝오버 행이 찌그러지고 겹치는 문제를 수정 (#173, `@onekuta` 감사)
- `tooltip` 턴 하단 통계 호버 툴팁이 대상이나 창 밖으로 벗어난 뒤 닫히지 않는 문제를 수정 (#169, `@Hibioru421` 감사)
- `motion` OS 동작 줄이기 설정이 켜져 있어도 사용자가 명시적으로 켠 입력창 및 사이드바 빔 애니메이션이 정상 재생되도록 수정 (#174, `@YttriumWillow` 감사)
- `windows` 비-ASCII 사용자 이름으로 인해 Antigravity의 `agy-node.cmd`가 실패할 때 설치된 `sidecar.json`을 로컬 ASCII 경로의 `node.exe`로 자동 패치해 Sidecar 실행 오류를 해결 (#138, `@xyjddd` 감사)

**성능**
- `motion` 창이 숨겨지거나 포커스를 잃으면 입력창 작업 빔과 3D 진행 구체 렌더링을 자동 일시 중지해 백그라운드 자원 소모를 절감 (PR #162)
- `sidebar` 호버 응답 미리보기의 DOM 감시 범위를 좁혀 전체 `document.body` 하위 트리 감시와 불필요한 레이아웃 재계산을 방지

### v2.18.0
- **서브에이전트 (Powertools) (Beta, 기본 꺼짐)**: 공식 MCP(`agy-powertools_external`)와 점진적 Skill을 통해 로컬 저장소의 읽기/쓰기, 테스트, 리뷰 작업을 로컬 OpenAI Codex(독립 `codex` CLI 및 Windows Store / macOS `Codex Desktop` 내장 바이너리를 자동 감지하고 대소문자 그대로의 동적 모델 목록과 모델별 추론 강도 지원) 또는 4대 프로토콜 사용자 지정 제공자 모델로 위임하며, `PreInvocation` 훅 오버헤드가 전혀 없습니다.
- **네이티브 도킹 사이드 창, 탭 및 전체 화면 작업 공간**: 개요 패널에 컨텍스트 링과 정확한 모델명 배지를 갖춘 `32px` 단일 줄 `서브에이전트 (Powertools)` 섹션을 추가했습니다. 클릭하면 기본 보조 창 탭 표시줄에 통합된 도킹 보기로 열거나 독립 전체 화면 작업 공간으로 확장할 수 있으며, 기본 Markdown, 접이식 블록, 사용자 말풍선을 재사용해 사고 과정, 도구 호출, `+X -Y` 파일 변경량, 컨텍스트/속도 팝오버, 후속 멀티턴 대화 및 복사 가능한 Codex 터미널 이어받기 명령을 표시합니다.
- **Direct-API 작업 공간 도구 엔진 및 4대 프로토콜 네이티브 웹 검색**: Direct-API 서브에이전트에서 줄 번호 포함 파일 읽기, glob/grep 검색, LCS 기반 정확한 줄 diff 집계, 단일 턴 내 읽기 전용 도구 병렬 실행, 단계별 원자적 세션 영속 저장을 지원하며, OpenAI, OpenAI Responses, Anthropic, Gemini 4대 프로토콜의 네이티브 웹 검색(미지원 시 자동 폴백 캐싱)을 제공합니다.

### v2.17.3
- **긴 붙여넣기 텍스트를 네이티브 `.txt` 첨부 파일로 자동 변환하는 기능 추가 (closes #135)**: **통계 및 채팅 -> 대화 향상**에 기본 꺼짐 상태의 **긴 붙여넣기 텍스트 자동 첨부** 토글과 설정 가능한 임계값(`1,000` / `2,000` / `4,000` / `8,000`자)을 추가했습니다. 활성화 시 메인 및 서브에이전트 입력창에 붙여넣은 긴 로그나 코드를 Antigravity 네이티브 `pasted-N.txt` 첨부 파일로 자동 변환하여 대화 전용 비공개 `.user_uploaded/` 디렉터리에만 저장합니다(작업 공간과 Git을 오염시키지 않음). 1 MB 초과, 기존 첨부 5개 이상, 이미지/파일 붙여넣기 또는 제한된 SSH 창에서는 기본 붙여넣기로 자동 폴백하며 오류 시 원문 전체 복구를 지원합니다.
- **멀티 기기 사용량 동기화 및 개요 기기별 분포 추가 (PR #140 통합 및 보강, `@oxibys` 감사)**: **시스템**에 기본 꺼짐 상태의 **멀티 기기 사용량 동기화**를 추가해 공유 폴더 또는 SSH로 여러 기기의 요청 및 비용 통계를 집계할 수 있습니다(채팅 본문은 동기화하지 않음). 이와 함께 **개요** 페이지의 **기기별 사용량 분포** 도넛 차트와 기기 필터, 요청별 기기 배지 및 CLI 도구 [scripts/sync.mjs](../scripts/sync.mjs)를 추가했으며, 비활성화 시 완전 무 I/O 및 무 SSH 스캔, SMB/NAS 멈춤을 방지하는 비동기 논블로킹 `sync.status`, 피어 JSON 허용 목록 검증과 경로 보호, `retryErrors` 및 `CHECKPOINT` 압축 호환성, [atomic-fs.mjs](../lib/atomic-fs.mjs) 원자적 쓰기 및 12개 언어 완전 일치를 적용해 보강했습니다.
- **원클릭 비동기 로컬 프록시 자동 감지 추가 (PR #155 참고 경량 재작성, `@x1han` 감사)**: **계정 및 프록시 -> 네트워크 프록시**에서 **자동 감지**를 클릭할 때만 실행되는 경량 순수 비동기 모듈 [proxy-detect.mjs](../lib/proxy-detect.mjs)를 추가했습니다. OS 시스템 프록시(Windows 전체 경로 `reg.exe`, macOS `scutil`, Linux `gsettings` 수동 모드, WSL2 호스트), 환경 변수 및 안전한 주요 프록시 포트 6개(개발 서버용 `:8080`/`:8888` 제외)를 점검하고 모두 실제 TLS+HTTPS 연결 검증을 거쳐 오탐을 차단합니다. 다른 `host:port` 후보로 전환할 때 기존 `authDraft`를 강제 초기화하여 프록시 간 자격 증명 유출을 방지하며 12개 언어 전체를 지원합니다.

### v2.17.2
- **의도 예측의 미처리 예외로 인한 사이드카 충돌 수정 및 추론 모델 호환성 개선 (closes #152)**: [intent-predictor.mjs](../lib/intent-predictor.mjs)에서 요청 취소나 HTTP 실패 시 `.finally()` 파생 거부로 Node 24 사이드카가 충돌하던 문제를 수정했습니다. `maxTokens`를 `70`에서 `256`으로 상향하고 빈 예측 결과 캐싱을 금지하며 `<think>`/`<thought>` 블록을 자동 제거합니다. [ai-provider.mjs](../lib/ai-provider.mjs)는 `temperature` 생략을 지원하고 `temperature`로 인해 HTTP 400이 반환되면 해당 매개변수 없이 1회 자동 재시도하며, 사고 과정 번역 수동 모드에서는 긴 사고 블록을 스크롤하지 않아도 되도록 번역 버튼을 상단에 고정 배치합니다.
- **우측「작업 진행 상황」패널 전면 개편 및 네이티브 `update_steps` 체크리스트 실시간 파싱 (closes #139)**: [progress.mjs](../lib/progress.mjs)에서 `PLANNER_RESPONSE`의 `update_steps`를 파싱합니다 (JSON 문자열과 배열 모두 지원, 5가지 상태 매핑, `task.md`와 최신 시각 기준 공존, 미완료 목록의 턴 간 연속 유지). [native-panels.js](../lib/native-panels.js)는 외곽 링이 없는 깔끔한 3D 파티클 구체를 유지하면서 20도트 알약형 진행률 바와 Antigravity 네이티브 단색 체크리스트 아이콘을 추가했고 (비실행 중 일시 정지된 단계는 멈춘 스피너 대신 이중 세로선 `pause`로 전환), 단계 목록이 있을 때 최근 도구 이력을 하단 `도구 N >` 접기 토글로 모아 클릭 시 제자리에서 펼치도록 개선했습니다.
- **`CHECKPOINT` 컨텍스트 압축 요청 집계 및 비용 산정 지원 (PR #161 통합 및 보강, `@csszyft` 감사)**: [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs), [session-parser.mjs](../lib/session-parser.mjs) 전반에서 실제 컨텍스트 압축 요청(`kind: 'compaction'`)을 사용량 합계, 예상 비용 및 할당량 추정에 포함했습니다. 실제 모델 열거값 보강 및 직전 생성 기반 결정적 폴백, 압축 프리필로 인한 일반 디코딩 속도 `avgTps` 저하 방지, 턴별 비용과 토큰 정합성 유지, 요청 목록의 `.pt-compaction-tag` 배지 및 12개 언어 호버 상세 툴팁을 제공합니다.
- **원자적 파일 쓰기 강화, 보안 강화 및 업데이터/프록시/macOS 안정성 수정**:
  - **고유 임시 파일 기반 원자적 쓰기 (closes #144)**: 공용 [atomic-fs.mjs](../lib/atomic-fs.mjs)(`${filePath}.${pid}.${uuid}.tmp`, 배타적 `wx` 생성, Windows 이름 바꾸기 재시도 및 `finally` 정리)를 도입해 저장소 전체 10곳의 설정 및 캐시 쓰기를 일괄 전환하여 다중 사이드카 병렬 `ENOENT` 경합을 근본 해결했습니다.
  - **로컬 사이드카 보조 UI 인증 fail-closed 강화 (closes #146)**: [sidecar-ui.mjs](../lib/sidecar-ui.mjs)에서 `token`이 누락되거나 공백일 때 `/api/*` 요청을 일괄 `401`로 차단하고 `crypto.timingSafeEqual` 상수 시간 비교로 전환했습니다.
  - **공유 프록시 속도 제한 시 GitHub Web Releases 폴백 (closes #151, PR #153 통합, `@BlankXP` 감사)**: GitHub API가 HTTP 403/429 제한에 걸리면 출처, 리디렉션 및 4 KB `.sha256` 한도를 엄격히 검증하는 Web Releases 경로(프록시 지원)로 자동 폴백하며, 동일 버전의 캐시된 릴리스 노트를 보존하고 모든 화면에서 `RATE_LIMITED` 오류 메시지를 다국어화했습니다.
  - **프록시 자동 재시작 서킷 브레이커 교착 상태 수정 (closes #141)**: 디버그 포트 준비 시 `lastProxyAutoRelaunchAt`가 잘못 지워지던 교착 상태를 수정하고 30분 자동 해제 TTL, 프록시 변경 또는 수동 재시작 시 자동 초기화 및 설정 화면의 차단 상태 경고를 추가했습니다.
  - **macOS Electron Helper 번들 오탐 수정 (closes #157, PR #158 통합 및 확장, `@xiaozixiaobei` 감사)**: `resolveMacSourceApp`과 `resolveAntigravityExecutable` 양쪽 모두에서 `Antigravity Helper.app`과 `Contents/Frameworks` 내장 번들을 일괄 제외했습니다.
- **UI 인터랙션 다듬기 및 12개 언어 현지화 확장**:
  - **터키어(`tr`) 현지화 추가로 12개 인터페이스 언어 지원 (PR #142 통합 및 완성, `@brhnshn` 감사)**: 9개 외부 언어 팩 전체 100% 항목 일치를 달성하고 터키어 번역 감지를 추가했으며, `tr`이 포함된 [lib/calendar-vendor.js](../lib/calendar-vendor.js) 재빌드, [docs/README_TR.md](README_TR.md) 추가 및 전체 12개 README 상단 언어 전환 바 업데이트를 완료했습니다.
  - **인라인 단계 및 명령 요약 번역과 i18n 핫 리로드 (PR #143 통합, closes #145, PR #156 통합, `@Hi-Jiajun`, `@oxibys` 감사)**: 사고 과정 번역 하위에 기본 꺼짐 상태의 `betaActivityTranslate` 세부 토글과 배치 번역 채널(비활성 시 오버헤드 0, 원문 속성 보호, AI 동시성 제한)을 추가하고, 12개 언어 서브에이전트/Swarm 및 요금제 업그레이드 안내 번역을 보완했으며, `custom-i18n.json` 변경 시 4초마다 자동 핫 리로드를 지원하고 분기 세션 기본 제목과 규칙에 하드코딩된 중국어를 현지화했습니다.
  - **팝오버 미세 인터랙션 개선 및 상태 표시 수정**: `PR #149`(`@zhangr930103` 감사)에서 두 가지 인터랙션을 선별 통합해 세션 통계 팝오버에 최근 14회 요청 처리량 스파크라인과 호버 십자선을 추가하고 컨텍스트 상세 팝오버에 구간/범례 양방향 호버 연동과 현재 단계 입력 캐시 2색 분할 막대를 추가했습니다. 또한 **계정 할당량** 팝오버 진행률 바를 선명한 6px 둥근 직선 바로 정비하고, 개요 페이지의 비사용자 지정 기간 선택을 기본 기간으로 자동 저장하며 (closes #160), 메인 턴이 끝난 뒤에도 실행 중인 사이드 질문(Side Question)과 활성 서브에이전트를 사이드바 실행 중 테두리 빔에 연동했습니다 (closes #150).

### v2.17.1
- **입력창 할당량 표시기에 5시간 한도와 주간 한도를 동시에 보여주는 동심 이중 링 지원 (closes #136, PR #137 아이디어 반영, `@CryingCamel` 감사)**: **설정 -> 통계 및 채팅 -> 할당량 기간**에 `5시간 + 주간` 옵션을 추가해 두 한도를 단일 통합 버튼과 `17x17` Apple 스타일 동심 이중 링 SVG로 통합했습니다 (바깥 링 = 5시간 한도, 안쪽 링 = 주간 한도. 각 링과 `94% / 77%` 수치가 독립적인 시맨틱 색상으로 표시되며 클릭 시 단일 **계정 할당량** 팝오버를 엽니다. 단일 풀 모델에서는 자동으로 단일 링으로 전환되며 **차분한 회색**, **아이콘만 표시** 및 좁은 창 반응형 모드를 모두 지원합니다).
- **서브에이전트 통계 활성화 시 중첩 서브에이전트 펼치기 버튼이 사라지는 문제 수정 및 호버 전체 제목 툴팁 추가 (closes #132, PR #134 참고, `@PIGzyj233` 감사)**: 개요 패널 서브에이전트 행의 `32px` 단일 줄 콤팩트 레이아웃을 유지하면서 중첩 부모 행에 React 안전 인라인 펼치기 프록시 버튼(`expand_more` 폴백 및 실시간 하위 개수 감지 포함)을 마운트하고, 모든 서브에이전트 제목에 Powertools 테마 연동 호버 툴팁을 연결해 마우스를 올리면 왼쪽으로 잘리지 않은 전체 제목을 표시합니다.
- **작업 중 입력창 테두리 빔 및 사이드바 실행 중 테두리 빔에 연속 속도 조절 슬라이더 추가 (closes #127)**: **모션 및 사이드바**에서 두 빔 각각에 `0.25x - 2.0x` 연속 속도 슬라이더를 추가했습니다 (기본값 `1.0x`, 단계 `0.05x`, 설정 내보내기 및 가져오기 호환, WebGL 위상 초기화 없이 실시간 부드러운 속도 조절 및 설정 미리보기 동기화 지원).
- **12시간 캐시보다 새로운 릴리스가 출시될 때 앱 내 업데이터가 무한 재시도 교착 상태에 빠지는 문제 수정 (closes #124)**: 백엔드의 `update.install`이 구조화된 `VERSION_CHANGED` 메타데이터를 반환하면서 `update-check.json`을 즉시 갱신하도록 수정해 **정보** 페이지, 우측 하단 알림 배너 및 보조 창이 자동으로 최신 버전에 동기화되며 설치 실패 시 **다시 확인** 버튼을 제공합니다.
- **macOS 원스텝 직접 실행 무응답 및 콜드 스타트 자동 재시작 시 로그인 해제 문제 수정 (closes #126, closes #128, PR #129 통합, `@statertly-pixel` 감사)**:
  - `RECORDED_NODE` / `nodePath`에서 Electron Helper 바이너리(`Antigravity Helper`)를 제외하고 업그레이드 시 이전에 생성된 손상 `.app` 실행기 래퍼를 자동 복구합니다 (#126 / PR #129).
  - macOS 콜드 스타트 자동 재시작 전에 안정화 유예 기간(`missingPortPolls >= 2`)을 추가하고, 메인 프로세스를 먼저 정상 종료한 뒤 `.app/Contents/` 전체 프로세스 트리(`Contents/Frameworks/` Helper 및 `language_server` 포함)가 완전히 종료될 때까지 대기한 후 단일 인스턴스로 재실행하며 `/usr/bin/open`에서 `-n`을 제거하고 `cleanGuiEnv`의 잔여 환경 변수를 정리합니다.
- **디스크 영속 증분 DB 이벤트 캐시 및 대용량 대시보드/할당량 RPC 성능 대폭 최적화 (PR #122 통합 및 보강, `@lnb-git` 감사)**: `.db/-wal` 지문으로 색인된 증분 이벤트 항목을 `plugin_data/agy-powertools/db-events-cache.json`에 영속 저장해 `dashboard`와 `quota.observe`에서 불필요한 전체 SQLite 강제 재스캔을 방지하고, 캐시 파일명 정규식 검증, 역직렬화 이벤트 스키마 검증 및 정규화, 명시적 `force: true` 시 즉시 디스크 기록으로 안정성을 강화했습니다.
- **브라질 포르투갈어(`pt-BR`) 현지화 추가로 11개 인터페이스 언어 지원 (PR #123 통합 및 완성, `@weesrnp` 감사)**: `v2.17.1` 기준 전체 724개 `uiEntries`에 대한 `pt-BR` 100% 키 일치를 달성하고 [lib/translator.mjs](../lib/translator.mjs)에 포르투갈어 번역 및 건너뛰기 감지를 연동했으며, `ptBR` 포함 [lib/calendar-vendor.js](../lib/calendar-vendor.js) 재빌드, [docs/README_PT_BR.md](README_PT_BR.md) 추가 및 전체 11개 README 상단 언어 전환 바의 `Português (BR)` 추가를 완료했습니다.

### v2.17.0
- **설정 페이지 6번째 분류「고급」추가 (모든 실험적 AI 기능 기본 비활성화, 온디맨드 지연 로딩으로 0바이트 부담)**:
  - **사고 과정 번역 (Beta)**: 별도 로그인 없이 바로 쓸 수 있는 **Google 번역** (Google Translate, 플러그인 독립 프록시 채널을 통한 `translateHtml` + `gtx` + Microsoft Edge 3단계 폴백)을 기본 내장하며, 사용자 지정 AI 모델 스트리밍 번역으로 전환할 수 있습니다. 접이식 사고 과정 블록에만 엄격히 적용되고 코드 블록, 인라인 코드, URL, 식별자를 플레이스홀더로 보호하며, 「번역문만 표시」 / 「원문과 번역문 함께 표시」, 뷰포트 자동 지연 로딩 / 「수동 클릭 번역」, 블록별 좌측 정렬 「원문 / 번역됨」 즉시 전환, 스트리밍 완료 후 전체 블록 캐시 보강으로 재열기 시 무재로딩, 기능 비활성화 시 로컬 `0600` 7일 캐시 자동 삭제를 지원합니다.
  - **입력창 의도 예측 (Beta)**: 응답 완료 시 기본 입력창이 비어 있으면 다음 입력 제안을 온디맨드로 생성하며, 이전 유휴 대화로 전환한 경우에는 빈 입력창을 클릭하거나 `Tab` 키로 포커스할 때만 생성합니다 (사이드바 기록 탐색 시 API 호출 없음). 생성 대기가 `160ms`를 넘으면 10개 언어의 재치 있는 로딩 문구를 인라인에서 부드럽게 순환 표시한 뒤, 준비되면 은은한 회색 고스트 텍스트와 미니멀한 `Tab` 힌트로 기본 플레이스홀더를 대체합니다 (`Tab`은 입력만 수행하고 자동 전송하지 않으며, 다시 비우면 메모리에 보관된 제안을 즉시 복원하고, 입력/붙여넣기/한글 IME 조합/`Esc` 시 즉시 취소 및 진행 중 요청 중단, 디스크 영구 저장 없음).
  - **멀티 프로토콜「사용자 지정 제공자」및 통합「모델 선택」**: 하위 프록시 [proxy.mjs](../lib/proxy.mjs)를 POST, JSON, SSE 스트리밍 지원으로 업그레이드하고 여러 제공자를 별도 `0600` 로컬 파일 `ai-providers.json`에 분리 저장합니다 (설정 내보내기/가져오기와 격리). 「제공자 추가」 / 「제공자 편집」 대화상자는 요금 페이지와 동일한 세그먼트 컨트롤로 **OpenAI 호환**, **OpenAI Responses**, **Anthropic 호환**, **Gemini 호환** 4대 프로토콜을 전환하며, API 키 표시/숨김 눈 아이콘 버튼, 원클릭 모델 불러오기 및 검색형 다중 선택, 연결 테스트를 제공하고 하단에서 **기본 모델**, **사고 과정 번역 모델**, **의도 예측 모델**을 통합 지정합니다.
- **입력창 하단 지표 정숙화 및 MD3 Expressive 물결 진행률 바 계정 할당량 팝오버 (closes #115, closes #116)**:
  - **통계 및 채팅**에 **입력창 지표 스타일** (`시맨틱 컬러` / `차분한 회색`)과 **아이콘만 표시** (인라인 숫자를 숨기는 Codex 스타일 미니멀 하단바, 클릭 시 전체 상세 표시)를 메인 및 서브에이전트 입력창에 함께 추가하고, **입력창 할당량 헤일로**에 **모노크롬** 색상을 추가했습니다.
  - 선택형 **입력창 할당량 표시기** (기본 꺼짐)와 독립 **할당량 기간** 선택기 (`자동 (낮은 항목)` / `5시간 한도` / `주간 한도`)를 추가해 현재 모델의 할당량 풀을 추적하며, 클릭 시 새롭게 설계된 `268px` 콤팩트 **계정 할당량** 팝오버가 **Material 3 Expressive** 물결 진행률 바 (사인파 활성 트랙, 4px 간격, 직선 비활성 트랙, 끝점 도트)와 명확한 그룹 타이포그래피 계층으로 열립니다.
- **좁은 창에서도 개요 패널 고정 (closes #114)**: 이름이 바뀐 **모션 및 사이드바** 분류에 **좁은 창에서도 개요 패널 고정** (기본 꺼짐)을 추가하고 개요 헤더에 네이티브 스타일 단색 핀 버튼 (고정 해제 시 외곽선, 고정 시 단색 채움)을 내장해 좁은 창에서도 우측 개요 패널을 고정 유지하며 수동 접기도 존중합니다.
- **설정 및 빠른 개요 팝오버 사용성 통합 개선**:
  - **제목 표시줄 빠른 개요**와 관리 페이지에서 마지막으로 방문한 탭과 설정 하위 분류를 영구 기억해 닫았다 열거나 대화를 전환해도 이전 위치로 바로 돌아갑니다.
  - 설정 페이지 두 번째 분류 이름을 **모션 및 사이드바**로 변경하고 번역 엔진, 표시 방식, 실행 방식, 지표 스타일, 헤일로 색상, 사이드바 빔 스타일 등 불균일한 선택 버튼을 깔끔한 드롭다운 선택기로 통일했습니다.
  - 모든 신규 기능과 10종 로딩 문구를 10개 인터페이스 언어에 완전 동기화하고 포괄적인 자동화 테스트를 보강했습니다.

### v2.16.14
- **Windows 계정 전환 시 `process-list-unavailable` 오류가 발생하며 자격 증명 복원을 건너뛰는 회귀 문제 수정 (closes #120)**: [relaunch-worker.mjs](../scripts/relaunch-worker.mjs)의 `listWindowsCredentialWriters()`를 재작성해 타임아웃이 잦은 무제한 `tasklist /FI USERNAME` 스캔을 제거하고, 먼저 빠른 전체 `tasklist /FO CSV /NH`를 실행해 비대상 `PID 0`(`System Idle Process`)을 건너뛴 뒤 잔류 자격 증명 기록 프로세스가 있을 때만 일치하는 `IMAGENAME + USERNAME` 단위로 좁혀 조회하며 다국어 무일치 응답도 지원하도록 개선했습니다.
- **WSL2 모드에서 프록시 재시작 실패 및 `not-applied` 상태 불일치 루프 수정 (closes #113)**: WSL2 재시작 시 `relaunch-worker.mjs`를 항상 Windows `%TEMP%`로 복사하고 일치하는 `cwd`로 실행해 9P UNC 경로 지연으로 인한 6초 ACK 타임아웃 초과를 방지했으며, `--wsl-distro=<distro>` 전달 및 허용 목록 검증을 추가하고 [relaunch-worker.mjs](../scripts/relaunch-worker.mjs)에서 WSL2 작업에 대해 단방향 `WSLENV` `/u` 항목으로 프록시 환경 변수, `AGY_POWERTOOLS_PROXY_SPEC`, `GODEBUG`를 전파하며 프록시 비활성화 시 자동으로 정리합니다.
- **SSH 원격 호스트에서 `node:sqlite`를 지원하는 Node 22.5+ 런타임 우선 탐색 (PR #117 통합, `@dubhe` 감사)**: [ssh-remote.mjs](../lib/ssh-remote.mjs)를 업데이트해 `nvm`, `fnm`, `mise`, `asdf`, `volta` 및 `~/.antigravity-hub-server/bin/agy-node`에서 `node:sqlite`를 지원하는 최상위 버전 Node 런타임을 탐색하며, 버전 세그먼트 앵커 필터링과 `set -e` 안전성을 강화했습니다.

### v2.16.13
- **위안화(CNY) 통화 환산을 백그라운드 자동 실시간 환율로 전환 (오프라인 기본값 `6.7`, 환율 설정 UI 제거)**: [pricing.mjs](../lib/pricing.mjs)에 `createExchangeRateStore`를 추가해 위안화 표시 선택 시 `createProxyFetcher()`를 통해 무료 공개 USD-CNY 실시간 환율을 백그라운드에서 자동 조회(기본 `open.er-api.com`, 보조 `api.frankfurter.app`, 24시간 로컬 캐시, 오프라인 또는 오류 시 무음으로 `6.7` 대체)하며, 설정 및 요금 탭에서 수동 환율 입력란과 기준 환율 안내를 제거했습니다.
- **Antigravity 2.35.2에서 응답 하단 작업 막대에 '턴 하단 통계'와 `...` 분기 버튼이 표시되지 않는 문제 수정 (closes #111)**: 단일 책임 헬퍼 `findResponseActionRow()`를 도입해 단일 턴 컨테이너 내에서 `[data-turn-content]` / `worked-for-collapsible` 바깥쪽 상위 요소까지 탐색하고 단일 버튼 툴팁 래퍼를 벗겨낸 뒤 속성, 아이콘 리가처, 연결된 툴팁, React fiber 메타데이터 순으로 단계별 폴백 탐지를 수행하며 `responseDoneCache` 캐시 적중도 복구했습니다.
- **좁은 창에서 빠른 개요 팝오버가 `64vw` 기준으로 성급히 축소되는 문제 수정 (closes #110, PR #109 통합, `@qimengdunjia` 감사)**: `.pt-qp-pop`의 고정 `64vw` 축소를 트리거 왼쪽 가용 공간 기반의 동적 `--pt-qp-max-w`로 대체해 `960px–1468px` 뷰포트에서도 왼쪽 여유 공간을 활용해 넓은 2열 레이아웃을 유지하고, 닫힘, 비활성화 또는 해제 시 속성을 정리합니다.
- **베트남어(`vi`) 현지화 및 `docs/README_VI.md` 추가 (PR #112 통합, `@nhattuan612` 감사)**: 지원 언어를 10개 언어로 확장하고 `v2.16.12`+ 기준 전체 623개 `uiEntries` 일치, `Worked for` / `Đã xử lý` 정규식 정합성 수정 및 전체 10개 README 상단의 `Tiếng Việt` 언어 전환 링크를 반영했습니다.

### v2.16.12
- **카테고리별 설정 UI 전면 개편 및 실시간 통합 검색 추가**: 설정 화면을 상단 5개 세그먼트 카테고리(일반, 빔 및 사이드바, 통계 및 채팅, 계정 및 프록시, 시스템)로 재구성하고 오른쪽에 카테고리 간 실시간 검색 상자를 배치했습니다. 4개의 종속 토글(점 4개 스피너 숨기기, 할당량 헤일로 주기, 소요 시간 클릭으로 도구 펼치기, 드롭한 프로젝트 자동 고정)을 상위 드로어 안으로 정리하고, 페이지 내에서 바로 전환 가능한 중복 보기 행 3개를 제거(저장값은 유지)했으며, 내보내기 / 가져오기 / 기본값 복원을 한 줄로 통합하고 설명을 간결하게 다듬은 뒤 '정보' 카드를 하단에 고정했습니다.
- **사이드바 실행 중 테두리 빔에 '내부 펄스'와 '외부 펄스' 스타일 추가**: 1px 초박형 애니메이션 윤곽선과 서로소 주기로 비동기 호흡 및 이동하는 3개의 빛무리, 다색 팔레트의 연속 색상 흐름, 잘림을 방지한 콤팩트 외부 광선, 전환 시 흔들림 없는 고정 미리보기 크기, 9개 언어 완전 현지화 및 라이트/다크 대비 조정을 적용했으며 기본 스타일은 '하단 스윕'을 유지합니다.
- **macOS 원스텝 직접 실행 하이브리드 방식 추가 (closes #87, closes #101, PR #105 통합, `@puyialeng233-spec` 감사)**: 실시간 설정을 공유하는 직접 실행 엔진 [launch-macos.mjs](../scripts/launch-macos.mjs)와 macOS 전용 설정 제어(실행 앱 만들기 / Finder에서 보기 / 실행 앱 삭제 / 실행 명령 복사)를 추가했습니다. 필요 시 `~/Applications`에 경량 `LSUIElement` 앱 `Antigravity (Powertools).app`을 생성하며, 원본 `.icns` 아이콘 자동 동기화와 `lsregister -f/-u` 캐시 갱신 및 깔끔한 제거를 지원합니다.
- **토큰 표시 단위, 경량 위안화(CNY) 통화 표시 및 시간 단위 소요 시간 올림 추가**:
  - **토큰 표시 단위**를 추가해 개요, 요청, 컨텍스트 창, 세션 통계, 서브에이전트, 턴 하단 전반에서 국제 표준 `K / M / B`(10억 이상 `B` 올림), 간체 중국어 `万 / 亿`, 번체 중국어 `萬 / 億` 중 선택할 수 있습니다.
  - 외부 네트워크 의존성 없는 **표시 통화**(`USD $` / `CNY ¥`)를 추가했으며, 기본 기준 환율 `7.2`와 사용자 지정 환율 입력을 통해 모든 비용 보기와 요금 탭에 일괄 반영됩니다.
  - 세션 통계와 서브에이전트 소요 시간이 1시간 이상이면 시/분/초(예: `21h 53m 18s` / `21小时53分18秒`)로 자동 올림되며, 개요 작업 진행 시계도 60분 이상에서 `h:mm:ss`로 동기화 표시됩니다.
- **UI 세부 다듬기 및 상호작용 수정**: 컨텍스트 링을 열 때 자동 포커스로 첫 번째 서브에이전트 툴팁이 의도치 않게 뜨는 문제를 수정(키보드 `:focus-visible` 포커스 필요)하고 툴팁 범위를 서브에이전트 이름 호버로 엄격히 제한했습니다. 개요 작업 진행 오브와 제목의 불필요한 툴팁 및 세션 통계의 미사용 '캐시 관찰 창' 행을 제거했고, '미리보기 중지' 버튼의 아이콘이 `stop` 텍스트로 깨져 보이던 문제를 선명한 인라인 SVG 아이콘으로 교체했습니다.
- **백엔드 안정성 및 보안 경계 강화 (PR #102, PR #103, PR #105, PR #106 선별 통합, `@puyialeng233-spec` 감사)**:
  - `sidecar.json`과 업데이트 워커에 `NODE_USE_ENV_PROXY: "0"`을 명시적으로 설정해 호스트 프록시 환경 변수의 간섭을 차단했습니다.
  - Windows 재시작기에서 `language_server_windows_*.exe`와 `agy.exe` 매칭 및 `tasklist` 실패 시 fail-closed 검증을 적용하고, 사용자 지정 `ANTIGRAVITY_USER_DATA_DIR` 유지, 빈 자격 증명 이메일 fail-closed 검사, Win32 JSON 파서의 `.NET JavaScriptSerializer` 업그레이드, 다중 계정 할당량 귀속 보호 및 동시 전환 잠금을 추가했습니다.
  - 보조 창(`sidecar-ui.mjs`) 업데이트 상태 머신에 `submitting` 단계, 단조 증가 `requestId` 및 `lastUpdateActionAt`을 추가해 폴링 경합을 제거했습니다.
  - [lifecycle.mjs](../lib/lifecycle.mjs)와 [update-manager.mjs](../lib/update-manager.mjs)에서 업데이트 수명 주기 전반의 `realpathSync.native` 루트 경로 고정(`TOCTOU` 방어)과 모든 정리/잠금 해제 경로의 `assertOwnedPath` 검증을 보강했습니다.

<details>
<summary>이전 버전 보기 (v2.16.4 - v2.16.11)</summary>

### v2.16.11
- **SOCKS5 프록시 환경에서 사이드카 충돌 수정 및 프록시 재시작 안정성 강화 (#93, #64)**: SOCKS5/SOCKS5H 환경에서 Node `fetch` 충돌을 유발하는 `NODE_USE_ENV_PROXY`를 제거하고 [pricing.mjs](../lib/pricing.mjs)를 `createProxyFetcher()`로 통합했습니다. Windows 재시작 ACK 대기를 6초로 늘리고 실패 시 `lastRelaunchAt`을 초기화하며, 외부 프록시 설정 변경 시 자동 재시작, `configureLaunchers()` 비차단 실행, 4초 디버그 포트 폴링 중 24시간 재시작 차단 쿨다운 유지를 적용했습니다.
- **다중 계정 전환 후 자격 증명 혼선 및 macOS 키링 접두사 디코딩 수정 (#97, #95)**: `refreshHash` 추출 및 충돌 보호를 추가하고, 계정 전환 재시작 시 현재 사용자 범위의 잔여 `language_server.exe`만 종료한 뒤 종료 후 동적 자격 증명 복원 및 `credential-user-scope` 정리를 수행합니다(권한 상승 프로세스나 일시적 복원 오류 시에도 IDE가 닫힌 상태로 멈추지 않도록 보호). 또한 `fromLsAddress` 검증과 `switchMismatch` 자가 복구 안내를 추가하고 JS와 Win32 C# 양측에서 macOS `go-keyring-base64:` 접두사를 일괄 해제합니다.
- **Windows `.gemini` NTFS 정션 지원 및 보조 창 설치 배너 멈춤 수정 (#96, #100)**: [lifecycle.mjs](../lib/lifecycle.mjs)의 `assertOwnedPath`에서 `.gemini` 루트 수준 심볼릭 링크/정션만 허용하고 하위 경로 심볼릭 링크 차단은 유지했으며, 크로스 볼륨 `EXDEV` 복사 대체 경로와 정보(About) 페이지의 `update.install` 오류 상세 표시를 추가했습니다. 업데이트 상태가 `installing`에서 `idle`로 돌아올 때 보조 창의 설치 진행 배너가 멈추는 문제도 수정했습니다.
- **사용자 지정 글꼴 굵기 적용 시 제목 가늘어짐 및 `body`의 `font-variation-settings` 틀어짐 수정**: [native-ui.js](../lib/native-ui.js)에 단조 증가 굵기 단계 `--agy-fw-*`를 도입해 호스트 Tailwind `--font-weight-*` 변수와 `body`의 `font-variation-settings: normal`을 재정의하고, 패널과 사이드바 모니터 스타일의 고정 굵기를 `--agy-fw-*`로 통합했습니다(사용자 지정 글꼴 굵기가 꺼져 있을 때는 기본 상태와 동일).
- **Node 24 Windows 환경에서 바이너리 `.lnk` 바로 가기 스캔 시 힙 손상 충돌 수정**: [launcher.mjs](../lib/launcher.mjs)의 `.lnk` 사전 검사를 `utf16le.toLowerCase()` 대신 ASCII 및 짝수/홀수 오프셋 UTF-16LE를 지원하는 무할당 원시 바이트 스캐너(`containsFoldedBytes`)로 교체했습니다.
- **`custom-i18n.json` 항목 길이 제한 상향 및 커뮤니티 PR 3건 통합 (#94, PR #98, PR #86, PR #83, `@mutezebra`, `@Nazumeki`, `@Hi-Jiajun` 감사)**:
  - `custom-i18n.json` 항목당 텍스트 제한을 400자에서 2000자로 확대했습니다 (#94).
  - 로컬 및 SSH 원격 창에서 `file://` URL 끝의 `:line[:col]` 이동을 지원하며, 경로 내 `#`, POSIX 실제 `:숫자` 파일명 및 잘못된 `:0` 인덱스를 안전하게 처리합니다 (PR #98).
  - 중복 구분선이 없는 12px 밀착 설정 레이아웃을 적용하고, 사이드바 실행 중 빔과 설정 미리보기를 6색 대칭 광선으로 개선하여 라이트 모드 번짐 효과와 실시간 `quota` 색상 동기화를 다듬었습니다 (PR #86).
  - 9개 언어 정적 UI 문자열 400개를 선별 통합하고 `controlOnlyLabels` 제목 보호 및 번체 중국어 번역 테이블 수정을 적용했으며, 개요 패널의 기본 `title`을 스코프 인식 테마 툴팁으로 업그레이드했습니다 (PR #83).

### v2.16.10
- **독립 프록시 활성화 시 HTTPS 터널이 우회되어 업데이트 확인이 실패하는 문제 수정 (PR #92, #90, `@qimengdunjia` 감사)**: `agent: false` 대신 전용 `https.Agent`로 터널링된 TLS 소켓을 재사용하고 본문 수신 중 `AbortSignal` 및 18초 업데이트 RPC 타임아웃을 맞췄습니다.
- **긴 작업의 도구 호출마다 발생하는 Windows IME 깜빡임 수정 (#89)**: `composerRingSig`를 하단 버튼에 실제 표시되는 항목으로만 축소하고 열린 팝오버는 실시간 상태를 읽도록 개선했습니다.
- **개인 설정 내보내기 및 가져오기 추가 (#88)**: 계정 자격 증명과 프록시 인증 정보를 제외하고 설정 JSON을 안전하게 내보내고 가져오며, 다른 OS에 없는 글꼴도 안전하게 기본값으로 대체합니다.

### v2.16.9
- **Windows 재시작기를 정적 순수 Node.js 워커로 교체하여 기업용 백신/EDR 오탐 요소 제거**: 패키지 내 검증된 `scripts/relaunch-worker.mjs`와 가시적 `scripts/relaunch-antigravity.cmd`를 사용해 PowerShell, 동적 `.ps1`/`.lnk` 생성, `WScript.Shell`, 숨김 플래그 및 자가 삭제를 완전히 제거하고, 순수 Node `.lnk` 사전 검사, 실제 ACK 검증 및 차단 시 수동 재시작 안내를 추가했습니다.
- **버퍼링된 도구 호출 꼬리 구간으로 인한 최고 속도(`peakTps`) 과대 계상 수정**: 극단적 단기 버퍼 플러시(`< 1500ms`, 비중 `< 6%`, `>= 500` 토큰)를 전체 요청 속도로 보정하고(기존 아카이브 포함), 지속 스트림과 Tukey 상한 울타리 기반의 `robustPeakTps`를 적용했습니다.

### v2.16.8
- **20 MB 초과 파일을 입력창에 드롭 시 네이티브 파일 참조로 자동 변환 (#46)**: Antigravity 기본 20 MB 첨부 제한을 유지하면서 20 MB 초과 로컬 파일만 내용을 읽지 않고 네이티브 파일 참조로 삽입합니다(혼합 드롭 시 일반 첨부 유지, 사이드바 및 SSH 원격 창 격리).
- **사이드바 표시 메뉴 번역 컨텍스트 보호 (PR #82 통합, `@statertly-pixel` 감사)**: `Project`, `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles`, `Decorations` 항목을 9개 언어 모두에서 메뉴 컨텍스트로 한정하여 동일한 이름의 대화나 프로젝트 제목이 오역되지 않도록 했습니다.

### v2.16.7
- **9개 언어 기본 다국어 지원 (프랑스어 PR #80 통합, `@oxibys` 기여)**: 프랑스어, 일본어, 한국어, 독일어, 스페인어, 러시아어를 모듈형 온디맨드 언어 팩(`lib/locales/` 및 `i18n.pack` RPC)으로 추가하고 9개 언어 README를 완비했습니다.
- **사이드바 표시 옵션 메뉴 번역 보완 (#79)**: `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles`, `Decorations` 및 메뉴 내 `Project` 항목을 추가했습니다.
- **Windows 11 재시작 후 Windows Terminal 잔류 및 창 닫힘 시 클라이언트 동반 종료 수정 (#61 후속, `@poneisme` 감사)**: 창 없는 CUI 중계(`-LaunchOnly`)와 `Start-Process` 조합으로 백신 오탐 없이 ConPTY 핸들 상속과 콘솔 연결을 완전히 차단했습니다.

### v2.16.6
- **실행 중 빔 활성화 시 사이드바 대화 행 클릭 불가 문제 수정**: Antigravity의 `position: absolute; inset: 0` 행 링크를 무너뜨리던 하위 요소의 `position: relative` 재정의를 제거하여 행 전체와 호버 버튼 클릭을 복구했습니다.
- **사이드바 하단 빔 레이어링 및 가장자리 페이드 개선**: `pointer-events: none` 빔 레이어를 호버 작업 막대 위로 올려(`z-index: 20`) 아이콘 뒤의 각진 잘림을 없애고, 좌우 가장자리 페이드 마스크(`.agy-sb-fade`)를 추가했습니다.

### v2.16.5
- **주간 할당량 및 사용량 통계 정확도 수정 (#63)**:
  - `lib/quota.mjs`: 0으로 초기화된 스캔이나 역행한 스캔이 유효한 체크포인트를 덮어쓰지 않도록 방지하고, 로컬 기록 감소 시에도 측정된 진행치를 유지합니다.
  - `lib/dashboard.mjs`: 모든 풀이 하나의 가장 이른 시작 시각을 공유하지 않고 각 요청을 해당 할당량 풀(Gemini / Claude / Argon)의 주간 주기 경계와 매칭합니다.
  - `lib/analytics.mjs`: 오래된 `.db` 파일이 정리되어도 주간 합계가 줄어들지 않도록 프로필별 원자적 사용량 아카이브(90일 보관, 최대 20,000건 요청)를 유지합니다.
- **UI 정리 및 설정 번역 추가**:
  - 입력창 컨텍스트 링, 서브에이전트 링, 속도 통계 트리거의 중복 호버 툴팁을 제거하여(`aria-label`은 유지) 열린 팝오버와 겹치지 않도록 했습니다.
  - 개요 비용 카드와 모델 통계 비용 헤더를 단순화하여 총 비용과 요청당 평균 비용만 표시하도록 정리했습니다.
  - 누락된 Antigravity 2.35.2 설정 번역 5건과 플레이스홀더 복원을 추가했습니다.
- **커뮤니티 PR 및 개선**:
  - **로컬 글꼴 패밀리 및 굵기 선택기 (PR #78, `@awei84` 기여)**: OpenType `name` 테이블과 내장 별칭으로 현지화 글꼴 이름을 추출해 검색할 수 있으며, 선택한 글꼴에서 지원하는 굵기만 표시하고 아이콘 글꼴과 xterm 터미널은 제외합니다.
  - **사이드바 실행 중 하단 빔 및 상단 고정 실행 중 그룹 (PR #76, `@whitzard0421` 기여)**: 둘 다 기본 꺼짐이며, 순수 CSS 하단 광선 효과(`prefers-reduced-motion` 준수)와 네이티브 사이드바 스타일의 실행 중 그룹을 제공합니다.
  - **사이드바에 폴더 드래그하여 프로젝트 생성 (PR #73, `@niuanhua-ydy` 기여)**: 로컬 폴더를 사이드바에 드롭해 프로젝트를 생성하며 디렉터리/심볼릭 링크 검증 및 SSH 원격 창 격리를 지원합니다.
  - **턴별 하단 통계 (PR #65, `@wwwsideexiecom-boop` 기여)**: 기본 꺼짐이며, 완료된 응답 하단에 모델, 캐시 적중률, 입력/출력 토큰, 추정 비용을 표시합니다.

### v2.16.4
- **Windows 재시작 시 콘솔 세션 상속 수정 (#61)**: 재시작 스크립트에서 `ProcessStartInfo`(`UseShellExecute = $false`, `CreateNoWindow = $true`)로 `Antigravity.exe`를 실행해 새 인스턴스가 PowerShell 콘솔 세션을 상속하지 않도록 수정했습니다.
- **macOS 대용량 OAuth 자격 증명 저장 시 argv 노출 방지 (#75)**: `/usr/bin/security -i` 16진수 명령이 4096바이트 줄 버퍼 한도에 근접하면 `stdin`으로 `/usr/bin/osascript -l JavaScript`와 `Security.framework`를 통해 기록하여 모든 크기에서 자격 증명이 `argv`에 노출되지 않도록 했습니다.
- **긴 대화 폴링 파싱 및 전송 부하 감소 (#62)**: 사이드카에서 파일 타임스탬프(`task.md` 포함), 실행 상태, 요금, 설정 기준으로 파싱된 세션 스냅샷을 캐시하고 변경이 없으면 `{ unchanged: true, stateRev }`만 반환합니다.
- **macOS 콜드 스타트 자동 재시작 쿨다운 및 경합 수정 (#64)**: 디버그 포트 또는 프록시가 준비되면 쿨다운 타임스탬프를 초기화하고, 동시 경로가 최대 한 번만 재시작을 예약하도록 조율했습니다.
- **인라인 편집 단축키 및 초안 복구 수정 (#70)**: 호스트의 `sendWithModEnter` 설정을 존중하고, 다른 창에서 대화가 시작될 경우 편집 전 초안과 첨부 파일을 복원합니다.
- **대화 전환 시 대체 목차 깜빡임 방지 (#74)**: 기본 `conversation-navigator` 마운트를 기다리는 220ms 유예 시간을 추가했습니다.
- **사용자 지정 번역 재정의, 2.35 슬래시 명령 번역 및 OS 로케일 기본값 추가 (#68, #69)**: `plugin_data/agy-powertools/custom-i18n.json` 추가 재정의, 2.35 신규 슬래시 명령 10종 번역 및 OS 로케일 기반 초기 언어 설정을 지원합니다.
- **커뮤니티 PR**: SSH 원격 초기 부팅 복구(PR #67, `@qimengdunjia`), Antigravity CLI 텔레메트리 통합 및 Argon 할당량 풀 분리(PR #71, `@zhangyu-ch`), 관리 페이지 상단 헤더 및 필터 바 고정(PR #72, `@niuanhua-ydy`).

</details>

전체 변경 이력은 [영문 README 변경 이력](../README_EN.md#changelog)에서 확인할 수 있습니다.

---

## 라이선스 및 링크

- **라이선스**: [MIT License](../LICENSE) (사용자 지정 날짜 범위 달력은 `react-day-picker` 및 `date-fns` 기반의 HextaUI를 수정해 사용합니다. 자세한 내용은 [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt) 참고)
- **이슈 제보**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (OS, Antigravity 버전, 플러그인 버전을 함께 기재해 주세요)
- **커뮤니티**: [LINUX DO](https://linux.do/)
