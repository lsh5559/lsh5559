# PDF 글자 깨기 · Outline Studio

소수의 작업자가 인터넷 링크로 접속해 사용하는 내부 PDF 프리플라이트 도구입니다.
PDF는 서버에 업로드하지 않고 각 사용자의 브라우저에서 Ghostscript WebAssembly로 변환합니다.

## 포함 기능

- PDF 다중 선택 및 드래그 앤 드롭
- Ghostscript `pdfwrite` + `-dNoOutputFonts`를 이용한 글꼴 윤곽선 변환
- 파일별 PDF 다운로드 및 일괄 ZIP 다운로드
- 진행 상태와 파일별 오류 표시
- 원본 PDF는 수정하거나 덮어쓰지 않음

## 로컬 실행

Node.js 20 이상 권장.

```bash
npm install
npm run dev
```

빌드:

```bash
npm run build
npm run preview
```

빌드 결과는 `dist/` 폴더에 생성됩니다.

## 인터넷에서 전용 링크로 접속 (이메일 로그인 없음)

이 프로젝트는 이메일 로그인이나 회원가입 대신 **비밀 URL 경로를 아는 사람만 접속하는 링크 보유자 방식**으로 배포할 수 있습니다. 링크의 경로에 256비트 무작위 키를 넣고, Cloudflare Pages Function이 요청마다 키를 서버 측에서 검사합니다. 앱과 정적 파일은 키가 포함된 경로에서만 제공되며, 기본 `pages.dev` 주소와 다른 경로는 404를 반환합니다.

> 링크를 전달받은 사람은 별도 로그인 없이 바로 사용할 수 있습니다. 반대로 링크가 유출되면 링크를 가진 누구나 접속할 수 있으므로, 개인별 사용자 식별이나 접근 기록 통제가 필요한 환경에는 적합하지 않습니다. 링크가 유출되면 Cloudflare Secret의 키를 교체해 기존 링크를 폐기하세요.

### 배포 절차

1. ZIP을 압축 해제한 뒤 `pdf-outline-site` 폴더 안의 파일과 폴더를 GitHub 저장소에 올립니다. `pdf-outline-site` 폴더 자체를 저장소 안에 한 단계 더 넣었다면 Cloudflare의 Root directory를 `pdf-outline-site`로 지정해야 합니다.

   **`pdf-outline-private-link-key.txt` 파일은 절대 GitHub에 올리지 마세요.** 접속 키가 저장소에 올라가면 링크를 아는 사람만 접속한다는 제한이 사실상 공개됩니다. 코드 저장소는 공개해도 되며, 이 프로젝트는 AGPL-3.0 조건을 따르므로 네트워크 사용자에게 대응 소스코드를 제공해야 합니다. 비공개 저장소를 쓴다면 사용자가 소스코드에 접근할 방법을 별도로 마련하세요.
2. Cloudflare Pages에서 저장소를 연결합니다.
3. Root directory는 프로젝트 파일이 저장소 최상위에 있다면 비워 두고, 하위 폴더에 있다면 해당 폴더명으로 지정합니다. Build command는 `npm run build`, Build output directory는 `dist`로 설정합니다.
4. Cloudflare 대시보드에서 **Workers & Pages > 해당 Pages 프로젝트 > Settings > Variables and Secrets**로 이동합니다.
5. `OUTLINE_ACCESS_KEY`라는 이름의 항목을 추가하고 **Encrypt/Secret**으로 저장합니다. 값은 64자리 소문자 16진수 키여야 합니다. 아래 명령으로 안전한 키를 생성할 수 있습니다.

   ```bash
   openssl rand -hex 32
   ```

   현재 제공된 `pdf-outline-private-link-key.txt` 안의 키를 그대로 사용해도 되지만, 그 파일은 GitHub에 올리지 말고 안전하게 보관하세요. 공개 저장소에 실수로 올렸다면 즉시 새 키를 생성하고 Cloudflare Secret도 교체하세요.

6. Production 환경에 Secret을 설정합니다. Preview 배포도 쓸 경우 Preview 환경에도 별도 키를 설정하세요. 키가 없거나 형식이 틀리면 사이트는 닫힌 상태(503)로 동작합니다.
7. 배포가 끝나면 공유 주소는 다음 형식입니다.

   ```text
   https://<프로젝트명>.pages.dev/t/<OUTLINE_ACCESS_KEY>/
   ```

8. 위 주소 전체를 작업자에게 전달합니다. 이메일 로그인이나 별도 비밀번호 입력은 없습니다.
9. 배포 후 기본 주소 `https://<프로젝트명>.pages.dev/`는 404이고, 전용 링크만 앱을 표시하는지 확인합니다.

**주의:** `functions/_middleware.js`는 Cloudflare Pages의 Functions 기능을 사용합니다. 정적 파일만 올리는 단순 호스팅으로 배포하면 링크 제한이 작동하지 않으므로, 반드시 Pages Functions가 포함된 방식으로 배포해야 합니다. 링크 자체는 비밀번호 없는 공유 키이므로 메신저나 문서에 공개 게시하지 말고, 유출 시 Secret 값을 교체한 뒤 새 링크를 전달하세요.

## 처리 및 개인정보

- 업로드한 PDF 파일은 브라우저 메모리와 WebAssembly 가상 파일 시스템에서만 처리합니다.
- PDF 원본/결과 파일을 이 앱의 서버나 데이터베이스에 저장하지 않습니다.
- 브라우저는 변환 엔진을 jsDelivr CDN에서 처음 로드합니다. 따라서 변환 시 브라우저가 CDN에 접속하지만, PDF 파일 자체는 CDN이나 앱 서버로 전송하지 않습니다.
- 작업 완료 후 페이지를 닫으면 브라우저 메모리의 작업 데이터가 해제됩니다.
- 매우 큰 PDF는 브라우저 메모리 부족으로 실패할 수 있습니다. 가능하면 데스크톱 Chrome/Edge에서 처리하세요.

## 변환 품질 관련 주의

Ghostscript 공식 문서는 `-dNoOutputFonts`가 글꼴 출력을 막고 텍스트를 선 또는 비트맵으로 저장한다고 설명합니다. 따라서 폰트 기반 텍스트는 윤곽선 처리되지만 비트맵 글꼴은 벡터가 아니라 이미지가 될 수 있습니다. 이 옵션은 출력이 더 커지고 처리 속도가 느려지거나 저해상도에서 텍스트 렌더링이 달라질 수 있으므로 주의가 필요합니다.

Ghostscript의 재생성 과정에서 일부 PDF의 투명도, 색상, 문서 목차/첨부파일/메타데이터가 달라질 가능성도 있습니다. 인쇄 제출 전 Acrobat 또는 실제 출력 환경에서 원본과 변환본을 반드시 비교하세요. 원본 PDF를 별도로 보관해야 합니다.

## 라이선스

이 프로젝트는 `@bentopdf/gs-wasm` 0.1.1을 사용합니다. 해당 패키지는 AGPL-3.0-only로 배포되며 네트워크를 통해 기능을 제공하는 경우 대응 소스코드 제공 의무가 발생할 수 있습니다. 프로젝트를 배포하기 전에 AGPL 조건을 검토하고, 사용자들이 대응 소스코드를 확인할 수 있도록 해야 합니다.

- Ghostscript WASM package: https://github.com/alam00000/bentopdf-gs-wasm
- Ghostscript documentation: https://ghostscript.readthedocs.io/
- JSZip: MIT License

이 저장소의 애플리케이션 코드도 AGPL-3.0으로 배포하는 것을 권장합니다. 법률 자문은 아닙니다.

Cloudflare 환경변수 적용을 위한 재배포
