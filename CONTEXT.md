# Context Glossary

## UI & Layout

* **Editor View**: CodeMirror 6 기반으로 일반 텍스트, 마크다운, JSON/JSONC, HTML 코드를 편집하는 영역입니다.
* **Preview View**: 포맷에 맞는 렌더링 결과를 표시하는 영역입니다.
  * **Markdown Preview**: `markdown_worker.ts`에서 HTML로 파싱하고 `MarkdownPreview`가 diff 기반 DOM 패치와 Mermaid SVG 캐시로 갱신합니다. 테이블(정렬 포함), 중첩 목록, 인용구, 들여쓰기된 펜스 코드 블록(```` ``` ````, `~~~`) 및 Mermaid 블록을 지원합니다. 코드 블록은 `highlight.js` 구문 강조와 LRU 블록 캐시(최대 500개)를 적용합니다. 로컬 이미지 상대경로는 `asset:` 프로토콜 URL로 변환하며, 로컬 파일 링크 클릭 시 새 창으로 엽니다. 다이어그램 클릭 시 `ZoomModal`(드래그 이동, 휠 확대/축소 `0.1x`~`10x`)을 엽니다.
  * **JSON Preview**: 주석(`//`, `/* */`)과 후행 쉼표를 제거한 뒤 JSON을 파싱해 구문 오류 메시지 또는 접기/펼치기 가능한 트리 뷰(최대 깊이 30)를 표시합니다.
  * **HTML Preview**: 에디터 스타일과 분리된 샌드박스 `iframe`(`sandbox="allow-scripts"`)에서 HTML/CSS를 렌더링합니다.
  * **Manual Refresh**: 디바운스 대기를 취소하고 현재 에디터 내용을 즉시 프리뷰에 반영합니다.
* **Split View**: 에디터 뷰와 미리보기 뷰를 가로(↔) 또는 세로(↕)로 나란히 배치하는 레이아웃입니다. 분할 뷰 상태에서 버튼을 다시 누르거나 `Cmd/Ctrl + 1`을 누르면 방향이 전환되며 비율이 5:5로 초기화됩니다.
* **Single View**: 에디터 뷰 또는 미리보기 뷰 중 하나만 표시하는 레이아웃입니다. 버튼을 다시 누르거나 `Cmd/Ctrl + 2`를 누르면 두 패널을 전환합니다.
* **Resizer Gutter**: 분할 뷰에서 패널 비율을 조절하는 드래그 바입니다. 가로 최소 200px, 세로 최소 100px을 유지하며 단일 뷰에서는 숨겨집니다.
* **Find & Replace**: 에디터용 찾기/바꾸기 위젯(`Cmd/Ctrl + F`, `Cmd/Ctrl + R`, 대소문자 구분, 일치 개수, `Enter`/`Shift + Enter` 이동, `Alt + Enter` 전체 바꾸기)과 프리뷰용 찾기 위젯(Markdown, JSON/JSONC, HTML `iframe` 하이라이트)을 제공합니다.
* **File Path Bar**: 에디터 하단에 현재 파일의 전체 경로를 표시하며, 저장되지 않은 파일은 `{파일명} — unsaved`로 표시합니다.

## File Support & Multi-Window

* **Supported File Formats**: `.txt`, `.md`, `.json`, `.jsonc`, `.html`, `.htm`을 지원합니다. `.txt`는 미리보기 없이 단일 뷰(에디터 전용)로 고정되고 레이아웃 전환 버튼과 단축키가 비활성화됩니다. 다른 지원 포맷으로 전환하면 이전 레이아웃 상태를 복원합니다.
* **Pending File & Multi-Window**: CLI 인자, macOS `RunEvent::Opened` 이벤트, 마크다운 로컬 파일 링크 클릭으로 전달된 경로를 백엔드 `PENDING_FILES` 맵에 창 라벨 기준으로 보관합니다. 프론트엔드 초기화 시 `get_pending_file` 커맨드로 경로를 꺼내 파일을 로드합니다. 앱이 이미 실행 중인 상태에서 외부 파일 열기 이벤트가 들어오면 새 창을 생성합니다.

## PDF Export

* **Native PDF Export**: macOS 11 이상에서 `WKWebView`의 `NSPrintOperation`을 호출해 검색 가능한 A4 PDF를 저장합니다. `supports_native_pdf_export`로 지원 여부를 먼저 확인합니다.
* **Canvas PDF Fallback**: 네이티브 PDF 출력을 지원하지 않는 환경에서 오프스크린 `iframe`에 프리뷰를 복제하고 `html2canvas`와 `jsPDF`로 페이지 단위 JPEG를 생성해 PDF로 저장합니다.

## Themes & Configuration

* **Theme Style**: `Minimalism`, `NeoBrutalism`, `Glassmorphism`, `Paper`, `Neumorphism`, `Cyberpunk` 6종 스타일을 제공합니다.
* **Theme Mode**: `Light`, `Dark` 모드를 제공하며 테마 스타일과 조합됩니다.
* **User Config**: OS 앱 설정 디렉토리의 `config.json`에 저장되는 설정(`theme_style`, `theme_mode`)입니다. Rust 백엔드의 `AppConfig`가 로드·저장을 담당합니다.

## Architecture

* **StorageAdapter**: Tauri IPC(`invoke`) 호출을 감싸는 인터페이스입니다. 프로덕션에서는 `TauriStorageAdapter`, 단위 테스트에서는 `InMemoryStorageAdapter`를 사용합니다.
* **PreviewSync**: 프리뷰 렌더링 요청을 디바운싱하는 헬퍼입니다. 일반 문서는 250ms, Mermaid 펜스를 포함한 마크다운은 800ms를 대기하며 수동 새로고침 시 즉시 실행합니다.
* **MarkdownPreview & Markdown Worker**: 파싱은 `markdown_worker.ts`에서 비동기로 수행하고, `MarkdownPreview`가 이전 요청 취소(revision 검사), 변경 구간 DOM 패치, Mermaid SVG 캐시를 관리합니다.
* **LayoutManager**: Split/Single 모드, 분할 방향, `.txt` 포맷 전환 시 이전 레이아웃 백업·복원, 5:5 비율 초기화를 캡슐화합니다.
* **ZoomModal**: Mermaid 다이어그램 SVG 확대/축소(`0.1x`~`10x`)와 드래그 이동 상태 및 모달 생명주기를 관리합니다.
