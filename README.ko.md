# Open PDF in Default App (Obsidian Plugin)

[English](README.md) | **한국어**

<a href="https://www.buymeacoffee.com/lungo" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="41" width="174"></a>

PDF 파일을 옵시디언에서 열면 내장 PDF 뷰어 대신 **운영체제에 지정된 기본 PDF 프로그램**(예: macOS 미리보기, PDF Expert, Adobe Acrobat 등)으로 즉시 열어주는 데스크톱 전용 옵시디언 플러그인입니다.

👉 **[Obsidian 커뮤니티 플러그인에서 설치하기](https://community.obsidian.md/plugins/open-pdf-external)**

## 주요 기능

- **모든 열기 경로 자동 가로채기**: 파일 탐색기, 빠른 전환기(Quick Switcher), 노트 내 위키링크/마크다운 링크(`[[doc.pdf]]`, `[[doc.pdf#page=3]]`, `[문서](doc.pdf)`), 검색 결과, 북마크, 백링크, `obsidian://` URI 등 어떤 경로로 PDF를 열든 시스템 기본 앱으로 바로 엽니다.
- **깜빡임 없는 동작**: 옵시디언 내장 PDF 뷰어가 잠깐 열렸다 닫히지 않도록 뷰 로드 전에 가로챕니다. 기존에 보고 있던 노트는 그대로 유지됩니다.
- **빈 탭 자동 정리**: `Cmd/Ctrl + 클릭` 등으로 새 탭이나 새 창에서 PDF를 열 때 생성되는 빈 탭/빈 팝아웃 창을 자동으로 닫고 기존 탭으로 포커스를 돌려줍니다.
- **임베드 & 미리보기 안전 보호**: 마크다운 노트 내 임베드(`![[doc.pdf]]`)나 호버 미리보기 팝오버에서는 외부 앱이 의도치 않게 실행되지 않습니다.
- **우회 열기 및 토글**:
  - PDF 파일 우클릭 메뉴의 **Open PDF in Obsidian**으로 필요할 때만 1회성으로 옵시디언 내장 뷰어에서 열 수 있습니다.
  - 명령어 팔레트에서 `Toggle opening PDFs in default app`으로 기능을 빠르게 켜거나 끌 수 있습니다.

## 설치 방법

### 커뮤니티 플러그인에서 설치 (권장)

1. 옵시디언 **설정 → 커뮤니티 플러그인 → 탐색(Browse)**을 엽니다.
2. **Open PDF in Default App**을 검색하거나 [플러그인 페이지](https://community.obsidian.md/plugins/open-pdf-external)에서 엽니다.
3. **설치(Install)** 후 **활성화(Enable)**합니다.

### BRAT으로 설치

1. 옵시디언에서 [BRAT](https://github.com/TfTHacker/obsidian42-brat) 플러그인을 설치하고 활성화합니다.
2. BRAT 설정 → **Add Beta plugin**을 클릭합니다.
3. `sjeon87/obsidian-open-pdf-external`을 입력하고 **Add Plugin**을 누릅니다.
4. **설정 → 커뮤니티 플러그인**에서 **Open PDF in Default App**을 활성화합니다.

### 수동 설치

1. [최신 릴리즈](https://github.com/sjeon87/obsidian-open-pdf-external/releases/latest)에서 `main.js`와 `manifest.json`을 다운로드합니다.
2. `<YOUR_VAULT>/.obsidian/plugins/open-pdf-external/` 폴더에 두 파일을 복사합니다.
3. 옵시디언을 재시작하거나 플러그인을 새로고침한 뒤 **Open PDF in Default App**을 활성화합니다.

## 개발 및 빌드

```bash
npm install
npm run build
npm test
```

## 라이선스

[MIT](LICENSE)
