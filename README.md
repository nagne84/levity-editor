# Levity Editor

Tauri 2, TypeScript, CodeMirror 6 기반의 데스크톱 텍스트/마크다운/JSON/JSONC/HTML 에디터입니다.

---

## 주요 기능

### 다중 포맷 편집 및 미리보기

* **Plain Text (`.txt`)**
  * 에디터만 표시되는 단일 뷰로 고정되고 레이아웃 전환 버튼과 단축키가 비활성화됩니다.
  * `.md`, `.json`, `.jsonc`, `.html`, `.htm`으로 전환하면 이전 레이아웃(Split/Single 및 분할 방향)을 복원합니다.
* **Markdown (`.md`)**
  * Web Worker(`markdown_worker.ts`)에서 비동기 파싱하고, `MarkdownPreview`의 diff 기반 DOM 패치와 Mermaid SVG 캐시로 대용량 문서의 재렌더링 비용을 줄입니다.
  * 테이블(정렬 포함), 중첩 목록, 인용구, 들여쓰기된 펜스 코드 블록(```` ``` ````, `~~~`), Mermaid 다이어그램을 지원합니다.
  * 코드 블록은 `highlight.js`로 구문 강조하며 Light/Dark/인쇄용 색상 팔레트와 워커 내 LRU 캐시(최대 500개)를 적용합니다.
  * 로컬 이미지 상대경로를 Tauri `asset:` 프로토콜 URL로 변환해 표시합니다.
  * 로컬 파일 링크(`.txt`, `.md`, `.json`, `.jsonc`, `.html`, `.htm`)를 클릭하면 새 에디터 창에서 엽니다.
  * Mermaid 구문 오류가 발생하면 에러 안내 박스를 표시합니다. 정상 렌더링된 다이어그램을 클릭하면 확대 모달(`ZoomModal`)이 열리며 드래그 이동과 휠 확대/축소(`0.1x`~`10x`)를 지원합니다.
  * 에디터 헤더의 `?` 버튼으로 마크다운 작성 가이드 모달을 열 수 있습니다.
  * 입력 디바운스는 일반 마크다운 250ms, Mermaid 포함 문서 800ms로 동작하며 수동 새로고침 버튼으로 즉시 갱신할 수 있습니다.
  * **PDF 내보내기**: macOS 11 이상에서는 `WKWebView` 네이티브 인쇄(`NSPrintOperation`)로 검색 가능한 A4 PDF를 저장하고, 미지원 환경에서는 오프스크린 `iframe` + `html2canvas` + `jsPDF` 페이지 분할 캡처로 폴백합니다.
* **JSON / JSONC (`.json`, `.jsonc`)**
  * 단일/다중 줄 주석(`//`, `/* */`)과 후행 쉼표를 제거한 뒤 파싱합니다.
  * 구문 오류 시 에러 메시지를 표시하고, 유효한 데이터는 접기/펼치기가 가능한 트리 뷰(최대 깊이 30)로 렌더링합니다.
* **HTML (`.html`, `.htm`)**
  * 샌드박스 `iframe`(`sandbox="allow-scripts"`)에서 에디터 스타일과 분리해 렌더링합니다.
  * 250ms 디바운스와 수동 새로고침을 지원합니다.

### 테마 시스템

* **스타일**: `Minimalism`, `NeoBrutalism`, `Glassmorphism`, `Paper`, `Neumorphism`, `Cyberpunk`
* **모드**: `Light`, `Dark`
* 선택한 `theme_style`과 `theme_mode`는 OS 앱 설정 디렉토리의 `config.json`에 저장되어 재실행 시 복원됩니다.

### UI 및 에디터 제어

* **드래그 비율 조절 바**: 가로 분할 최소 200px, 세로 분할 최소 100px을 유지합니다. 단일 뷰에서는 숨겨지며, 분할 방향 전환·새 파일·파일 열기 시 5:5 비율로 초기화됩니다.
* **찾기 및 바꾸기**
  * 에디터: 찾기/바꾸기 위젯(`Cmd/Ctrl + F`, `Cmd/Ctrl + R`), 대소문자 구분(`Aa`), 일치 개수 표시, `Enter`/`Shift + Enter` 이동, `Alt + Enter` 전체 바꾸기를 지원합니다.
  * 프리뷰: Markdown, JSON/JSONC, HTML `iframe` 내 검색어 하이라이트와 이전/다음 이동을 지원합니다.
* **파일명 직접 수정 및 경로 바**: 상단 입력창에서 파일명을 바꾼 뒤 저장하면 Save As 다이얼로그를 열고, 확장자가 바뀌면 구문 강조와 프리뷰를 즉시 전환합니다. 하단 경로 바에는 전체 경로 또는 `unsaved` 상태를 표시합니다.
* **에디터 새로고침 및 알림 토스트**: 저장된 파일은 디스크 원본으로 복원하고, 새 파일은 내용을 초기화합니다. 작업 결과는 우측 하단 토스트로 5초간 표시합니다.
* **CLI 인자 및 macOS 파일 열기**: 실행 시 전달한 파일 경로 또는 macOS `RunEvent::Opened` 이벤트를 처리하며, 앱이 이미 실행 중이면 새 창으로 엽니다.

### 단축키

| 동작 | macOS | Windows / Linux |
| --- | --- | --- |
| 파일 열기 | `Cmd + O` | `Ctrl + O` |
| 파일 저장 | `Cmd + S` | `Ctrl + S` |
| 새 파일 | `Cmd + N` | `Ctrl + N` |
| 찾기 (포커스/모드에 따라 에디터 또는 프리뷰) | `Cmd + F` | `Ctrl + F` |
| 에디터 찾기/바꾸기 | `Cmd + R` | `Ctrl + R` |
| 분할 뷰 전환 / 가로·세로 토글 | `Cmd + 1` | `Ctrl + 1` |
| 단일 뷰 전환 / 에디터·프리뷰 토글 | `Cmd + 2` | `Ctrl + 2` |
| 파일명 입력창 포커스 | `F2` | `F2` |
| 열린 모달 또는 검색 위젯 닫기 | `Escape` | `Escape` |

---

## 프로젝트 구조

```text
src/
├── main.ts                    # 이벤트 바인딩, 검색, 파일 I/O 흐름, PDF 내보내기 조율
├── editor.ts                  # CodeMirror 6 인스턴스 및 언어 확장 전환
├── format_helper.ts           # 파일 확장자 감지 및 로컬 파일 링크 판별
├── markdown_parser.ts         # 마크다운 → HTML 변환 (테이블, 목록, 코드 블록, Mermaid)
├── markdown_preview.ts        # diff 기반 DOM 패치 및 Mermaid SVG 캐시
├── markdown_worker.ts         # 마크다운 파싱 Web Worker 엔트리
├── markdown_worker_client.ts  # Worker 요청/응답 클라이언트
├── json_viewer.ts             # JSON/JSONC 주석 제거 및 트리 뷰 렌더러
├── pdf_export.ts              # html2canvas + jsPDF 기반 폴백 PDF 생성
├── preview_sync.ts            # 프리뷰 디바운스(250ms / 800ms) 및 수동 새로고침
├── layout_manager.ts          # Split/Single 레이아웃 및 .txt 포맷 상태 복원
├── zoom_modal.ts              # Mermaid 다이어그램 확대/축소/이동 모달
├── theme.ts                   # 테마 스타일·모드 클래스 적용
└── storage_adapter.ts         # Tauri invoke 추상화 (Tauri / InMemory 어댑터)

src-tauri/src/
├── main.rs                    # 데스크톱 진입점
├── lib.rs                     # Tauri 빌더, CLI 인자, 메뉴, macOS Opened 이벤트
├── native_pdf.rs              # macOS WKWebView NSPrintOperation PDF 출력
├── commands/
│   ├── config.rs              # 설정 로드/저장 커맨드
│   ├── file_io.rs             # 파일 I/O, 다이얼로그, 새 창, 대기 파일 커맨드
│   └── pdf.rs                 # 네이티브 PDF 지원 여부 확인 및 내보내기 커맨드
└── models/
    └── config.rs              # AppConfig 모델 및 config.json 입출력
```

---

## 개발 및 테스트 실행

### 의존성 설치

```bash
npm install
```

### 개발 모드 실행

```bash
npm run tauri dev
```

### 유닛 테스트

* **프론트엔드 (Vitest, 10개 파일 / 61개 테스트)**
  ```bash
  npm test
  ```
* **Rust 백엔드 (Cargo Test, 7개 테스트)**
  ```bash
  cd src-tauri
  cargo test
  ```

### 프로덕션 빌드

```bash
npm run tauri build
```

---

## macOS 보안 경고 해결

Apple Developer 서명·공증 없이 로컬에서 빌드한 `.dmg`/`.app` 파일을 다른 Mac에서 열면 Gatekeeper가 **"손상되었기 때문에 열 수 없습니다"** 경고를 표시할 수 있습니다. 아래 방법 중 하나로 해제합니다.

1. **터미널에서 격리 속성 제거**: 앱을 응용 프로그램 폴더로 옮긴 뒤 실행합니다.
   ```bash
   sudo xattr -d com.apple.quarantine /Applications/Levity\ Editor.app
   ```
2. **우클릭으로 열기**: 응용 프로그램 폴더에서 `Levity Editor`를 우클릭 → `열기` → 경고창의 `열기`를 선택합니다. 계속 차단되면 `시스템 설정` → `개인정보 보호 및 보안`에서 허용합니다.

---

## CLI 연동 가이드

터미널에서 `levity {파일 경로}`로 에디터를 실행하도록 설정할 수 있습니다.

### macOS

* **Zsh 별칭**
  ```bash
  echo "alias levity='open -a \"Levity Editor\"'" >> ~/.zshrc
  source ~/.zshrc
  ```
* **래퍼 스크립트 (`/usr/local/bin/levity`)**
  ```bash
  #!/bin/bash
  if [ -z "$1" ]; then
    open -a "Levity Editor"
  else
    ABS_PATH=$(python3 -c "import os, sys; print(os.path.abspath(sys.argv[1]))" "$1")
    open -a "Levity Editor" "$ABS_PATH"
  fi
  ```
  작성 후 `sudo chmod +x /usr/local/bin/levity`로 실행 권한을 부여합니다.

### Windows

* **Batch 스크립트 (`levity.bat`)**: `PATH`에 포함된 폴더에 아래 내용을 저장합니다.
  ```cmd
  @echo off
  if "%~1" == "" (
      start "" "Levity Editor.exe"
  ) else (
      start "" "Levity Editor.exe" "%~f1"
  )
  ```
* **PowerShell 함수**: `notepad $PROFILE`로 프로필을 열고 아래 함수를 추가합니다.
  ```powershell
  function levity {
      param([string]$Path)
      if ($Path) {
          $AbsPath = Resolve-Path -Path $Path -ErrorAction SilentlyContinue
          if (-not $AbsPath) {
              $AbsPath = [System.IO.Path]::GetFullPath($Path)
          }
          Start-Process -FilePath "Levity Editor.exe" -ArgumentList "`"$AbsPath`""
      } else {
          Start-Process -FilePath "Levity Editor.exe"
      }
  }
  ```

### Linux

* **심볼릭 링크**
  ```bash
  sudo ln -s /usr/bin/levity-editor /usr/bin/levity
  ```
* **쉘 별칭**: `~/.bashrc` 또는 `~/.zshrc`에 `alias levity='levity-editor'`를 추가합니다.
* **래퍼 스크립트 (`/usr/local/bin/levity`)**
  ```bash
  #!/bin/bash
  if [ -z "$1" ]; then
    levity-editor
  else
    ABS_PATH=$(realpath "$1")
    levity-editor "$ABS_PATH"
  fi
  ```
  작성 후 `sudo chmod +x /usr/local/bin/levity`로 실행 권한을 부여합니다.
# levity-editor
