# current_status.md — 진행 상황

> 개발을 다시 시작할 때 이 파일을 먼저 읽고, 작업이 바뀔 때마다 갱신합니다.
> 한 일을 다시 하거나, 되던 것을 깨지 않도록 이어 주는 기록입니다.

## 현재 단계
<!-- PRD 7. 개발 단계 중 지금 진행 중인 단계 번호와 이름 -->
(4) 영향도 — 키 없이 할 수 있는 부분 완료(규칙·화면 연결, 시나리오 2 규칙 검사 통과). (3)·(4) 모두 남은 것: API 키를 넣고 실제 AI 분석으로 확인
※ (1)의 "DB 연결"은 사용자 요청으로 DB 서버 대신 브라우저 저장소(IndexedDB)로 대체, 읽기·쓰기 확인 완료

## 완료
<!-- 끝난 단계와 작업. 날짜와 함께 한 줄씩 -->
- 2026-12-09 (0) 문서 읽기 완료: PRD.md, CLAUDE.md, readme.md, current_status.md, examples.md
- 2026-12-09 Node.js v26.14.0 LTS 설치(winget, `C:\Program Files\nodejs`). 기존 터미널은 PATH 갱신 전이라 앱 재시작 필요할 수 있음
- 2026-12-09 (1) 뼈대: Next.js 16.5.1(App Router, Turbopack) + TypeScript + Tailwind v4, `.gitignore`, `.env.example`
- 2026-12-09 (2) 기본 화면: 상단 메뉴(현재 메뉴 밑줄), 화면 1 흐름도(검색·목록·React Flow+dagre·상세 패널·미등록 배지), 화면 2 로직 등록(입력·WAS일 때 Java 칸·분석·편집 표·저장·목록·삭제 확인 상자), 화면 3 영향도·간소화(로직 선택·탭·결과 표·경고). 모두 `lib/mock.ts` 가짜 데이터
- 2026-12-09 (1) 저장소 교체: 사용자가 DB를 연결하지 않기로 함 → Prisma·Neon 제거, `lib/store.ts`(IndexedDB) + `lib/normalize.ts` 작성, `npm run check:store`로 읽기·쓰기·교체·함께 삭제 확인. CLAUDE.md·readme.md 갱신

- 2026-12-09 (3) 키 없이 진행(사용자 요청): `lib/graph.ts`(검색·원천 방향 탐색·순환 방지), `lib/ai.ts`(JSON+zod 검사, 1회 재시도, 거절 시 서버 대체 모델), `/api/analyze`(maxDuration 60, 300,000자 제한, sources 1개당 1행), 화면 1·2를 저장소·분석 API에 연결, `lib/mock.ts`에서 화면 1·2용 가짜 데이터 제거

- 2026-12-09 Git(2.56.1, `C:\Program Files\Git`) 저장소 생성, 브랜치 `main`, 이 저장소에만 커밋 이름·이메일 설정, 첫 커밋. `sample_queries.md`는 사용자 요청으로 `.gitignore`에 넣어 커밋 제외
- 2026-12-09 GitHub 원격: `https://github.com/cej34567/daishin.git` (주소에 `cej34567` 계정 지정, public). 처음엔 cej34567Abodng/daishin에 올렸다가 사용자 요청으로 변경(이전 저장소는 그대로 둠). PC에 있던 다른 계정(Nyong-Park) GitHub 로그인 정보는 사용자 요청으로 삭제. push는 로그인 창이 필요해 사용자 터미널에서 실행

## 진행 중
<!-- 지금 하고 있는 작업과 어디까지 했는지 -->
- (3) 남은 확인: `.env`에 ANTHROPIC_API_KEY → 화면 2에서 예시 1·2를 실제 분석·저장 → 기대 매핑과 비교 → 화면 1 시나리오 1. AI 추출 결과가 기대 매핑과 다르면 `/api/analyze`의 SYSTEM_PROMPT 조정
- 참고: 브라우저 창(미리보기)의 저장소에는 확인용으로 예시 1·2 기대 매핑을 직접 넣어 둠(로직 2건). 화면 2 목록에서 삭제 가능
- 복잡한 흐름 확인용 예시 30개(사용자 요청, 2026-12-09): `samples/build-sample.mjs` → `samples/complex-queries.md`(원문 + 기대 매핑), `samples/complex-seed.json`(로직 30, 매핑 157). 화면·외부 수신 → 일(TB_D_*) → 월(TB_M_*) → 리포트(TB_R_*) → 대시보드(TB_R_DASH) 5단계, `TB_CUST.CUST_GRD`는 월 집계로 다시 갱신되는 순환. 미리보기 브라우저 저장소에 넣어 둠(총 로직 32건). 매핑은 사람이 쓴 기대값이며 AI 분석 결과가 아님
  - 규칙 확인: `TB_R_DASH.HIGH_CHURN_CNT` 원천 흐름 노드 27·화살표 31, `TB_CUST.CUST_GRD` 하류 8개·최대 4단계
- 화면 1 변경(사용자 요청, 2026-12-09): 검색창 앞에 테이블·컬럼 콤보박스. 둘 다 선택은 필수 아님, 컬럼은 테이블을 먼저 골라야 선택 가능. 테이블만 고르면 그 테이블 모든 컬럼의, 컬럼까지 고르면 그 컬럼의 사전(적재되는) 흐름 + 사후(사용되는) 흐름을 함께 그림(`buildLineageFlow`). 검색 결과를 누르면 콤보박스도 같이 바뀜. 빈 화면 문구는 "테이블이나 컬럼을 선택하면 흐름도가 표시됩니다."로 바꿈(PRD 문구와 다름). 상세 패널에 "사용 로직" 추가
- 화면 1 상자 더블클릭(사용자 요청, 2026-12-09): 그 컬럼을 적재하는 로직 원문 전체를 보여 줌(`LogicCodeView`). 적재 로직이 여럿이면 위에서 골라 봄. 적재 위치는 규칙으로 찾음(`lib/codeLocate.ts`: 대상 테이블에 쓰는 INSERT/UPDATE/MERGE 문부터 컬럼 이름이 처음 나오는 줄) → 노란 줄로 표시하고 첫 화면에 보이게 스크롤. "← 뒤로가기" 버튼이나 브라우저 뒤로가기로 흐름도 복귀. 흐름도는 숨기기만 해서 확대·위치·선택이 그대로 남음
- 화면 2 "파일로 일괄 등록"(사용자 요청, 2026-12-09): JSON 파일의 로직·매핑을 AI 분석 없이 그대로 저장(`lib/bulkImport.ts`, zod 검사). 같은 이름 로직은 덮어씀(확인 상자에서 개수 안내). 형식: `[{ name, type, sql_text, java_text, mappings: [{ target_table, target_column, source_table, source_column, transform, snippet }] }]`
  - 올릴 파일: `samples/all-logics.json` = 예시 30개 + PR_M_CUST_SCORE(사용자가 AI로 분석·저장한 매핑 32건). 로직 31개, 매핑 189건. `samples/complex-seed.json`(30개)도 같은 형식
  - 확인: `npm run check:store`에 일괄 등록 검사 추가. 빈 저장소(127.0.0.1 주소)에서 올리기 → 31개·189건, 다시 올리기 → 31개 덮어씀(늘지 않음), 잘못된 파일 → 오류 안내, 흐름도 정상
  - `next.config.ts`에 `allowedDevOrigins: ["127.0.0.1"]` 추가(개발 서버 확인용, 배포 영향 없음)
- 흐름도: 큰 그래프가 화면에 다 들어오도록 최소 확대 배율 0.1, 선택 컬럼이 바뀌면 화면 맞춤을 다시 함(`FlowGraph.tsx`)

## 다음 할 것
<!-- 바로 다음에 할 작업 순서대로 -->
작업 계획 (PRD 7. 개발 단계)
1. (3) 남은 확인 (위 진행 중)
2. (4) 남은 확인: 키를 넣고 화면 3에서 예시 2 수정본(`>= 65`)으로 영향도 확인 → `TB_C001.GRD_CD` 변경, `TB_B001.CUST_GRD`(1단계) + 주황 경고
3. (5) 간소화: `/api/simplify` → examples.md 시나리오 3으로 확인
4. (6) 다듬기: 빈 상태·오류 화면, 1024px 이하 반응형, GitHub → Vercel 배포

## 미해결 이슈
<!-- 아직 못 푼 문제, 오류, 사용자에게 물어볼 것 -->
- ANTHROPIC_API_KEY — (3)단계 AI 분석부터 필요

## 임의 결정
<!-- PRD에 답이 없어 개발 중 정한 것. 사용자가 확인할 수 있게 남김 -->
- sample_queries.md는 사용자가 만든 샘플 파일로, 개발 문서에서 제외
- **저장소: 브라우저 IndexedDB** (사용자: "db는 연결하지 않을거야, 다른 방법을 찾아서"). 이유: Vercel 서버는 파일 저장이 유지되지 않아 서버 파일 저장 불가, localStorage는 용량(약 5MB)이 작아 긴 프로시저에 부족. 영향: 데이터는 그 PC의 그 브라우저에만 남고, 사이트 데이터를 지우면 사라짐(PRD Not in v1의 "여러 사람이 함께 쓰기" 제외와 맞음)
- 저장소 구조는 CLAUDE.md 표 그대로(logic, column_mapping, snake_case 필드), 저장은 한 트랜잭션에서 매핑 전체 교체, 삭제 시 매핑 함께 삭제
- 흐름 연결·영향도 탐색(규칙)은 저장소가 있는 브라우저에서 실행. 서버 API는 AI 호출(analyze, simplify)만. 영향도는 `/api/analyze`를 재사용 → `/api/logic`, `/api/lineage`, `/api/impact` 라우트는 만들지 않음
- 특수 원천((상수)·(화면입력)·(파라미터))의 source_column은 대소문자 유지(examples.md `(화면입력).custId` 기준)
- 테이블·컬럼이 빈 행(대상 테이블·대상 컬럼·원천 테이블 중 하나라도 빈 값)은 저장 시 제외
- 화면 1 → 화면 2로 넘길 때 테이블 이름은 URL 쿼리(`/logic?table=TB_xxx`)로 전달
- 색상: 강조 #1e2a4a(짙은 남색), 경고 #c2410c(주황), 오류 #b91c1c(빨강) — `app/globals.css`
- PRD에 문구가 없는 보조 문구: 상세 패널 빈 상태 `상자나 화살표를 누르면 상세가 표시됩니다.`, 흐름도 빈 자리 `컬럼을 검색해 선택하면 흐름도가 표시됩니다.`, 필수 칸 안내 `로직 이름을 입력해 주세요.` / `SQL·프로시저를 입력해 주세요.`, 표 `행 추가` 버튼, 진행 중 버튼 `확인 중…` / `제안 받는 중…`, 확인 상자 `취소`·`삭제`
- 필수 칸 빨간 안내는 칸을 한 번 벗어난 뒤(blur)부터 표시
- 화면 3에서 WAS 로직은 SQL과 Java를 각각 현재/수정본으로 나란히 표시
- 화면 3 드롭다운 기본값 `로직 선택`(미선택)
- 반응형은 Tailwind `lg`(1024px) 기준으로 미리 적용(본격 확인은 (6))
- 개발 서버 실행 설정 `.claude/launch.json` (npm run dev, 3000번)
- `AGENTS.md`는 `next dev`가 자동으로 만드는 파일(Next.js 안내)
- AI 모델: CLAUDE.md대로 `ANTHROPIC_MODEL` 기본값 `claude-sonnet-5-5`, effort `medium`, 스트리밍(max_tokens 64000). 지원 모델이면 AI가 요청을 거절할 때 서버 쪽 대체 모델로 자동 재시도(`server-side-fallback-2026-07-01`, `fallbacks: "default"`)
- 키 없음·인증 실패는 재시도하지 않고 바로 `분석에 실패했습니다.` 표시. 서버 로그에는 오류 종류만 남기고 원문은 남기지 않음
- AI 지시 규칙: WHERE·JOIN ON·GROUP BY 조건에만 쓰인 컬럼은 원천 아님 / 뒤의 UPDATE·MERGE가 같은 대상 컬럼을 바꾸면 그 원천도 포함 / Java에서 파생된 화면 값은 원래 입력 이름(예: age)
- 검색: `.`이 있으면 `테이블.컬럼` 전체에서 부분 일치, 없으면 컬럼명 부분 일치. 특수 원천((상수) 등)은 검색 목록에서 제외
- 저장소 오류 문구(PRD에 없음): `로직 목록을 불러오지 못했습니다.` / `저장하지 못했습니다.` / `삭제하지 못했습니다.`
- 흐름도 화살표 상세의 "해당 코드 부분"은 AI가 준 snippet. 같은 원천→대상이 여러 로직에 있으면 화살표를 로직마다 따로 그림
- 영향도: 비교는 수정 로직의 저장된 매핑 vs 수정본 AI 추출 매핑. 하류 탐색은 다른 로직의 저장 매핑 + 수정본 매핑으로(수정 로직의 옛 매핑 제외). 하류는 가장 가까운 단계만, (컬럼, 로직)별 1행. 바뀐 컬럼끼리는 하류에 다시 넣지 않음
- 이전·이후 원천·가공 표시는 `원천1, 원천2 / 가공` 형식. 영향받는 테이블 수 = 하류 컬럼의 테이블 종류 수
- `/api/analyze` 호출 코드를 `lib/analyzeClient.ts`로 빼서 화면 2·3이 함께 씀
- 화면 3 간소화 탭은 아직 가짜 데이터((5)에서 교체)

## 동작 확인된 기능
<!-- 되는 것으로 확인한 기능. 고친 뒤 다시 확인할 목록 -->
- `npm run build` 성공
- (4) `npm run check:impact` 통과: examples.md 시나리오 2 — 예시 2 수정본(60→65) 비교 시 `변경 TB_C001.GRD_CD`, 하류 `TB_B001.CUST_GRD / PR_LOAD_B001 / 1단계`. 바뀐 것 없음·추가·삭제·여러 단계·순환도 확인
- (4) 브라우저: 화면 3 로직 목록이 저장소에서 나옴, 로직 선택 시 현재 로직·수정본(WAS는 Java 포함), 키 없이 `영향도 확인` → `영향도를 확인하지 못했습니다.`
- `npm run check:store` 통과: examples.md 예시 1·2 저장(대문자·공백 정리, 화면입력 이름 유지, WAS 아니면 java_text null) → 목록·매핑 수 → 다시 저장 시 매핑 교체 → 삭제 시 매핑 함께 삭제
- `npm run check:graph` 통과: examples.md 시나리오 1 — `cust_grd` 검색, `(화면입력).age → TB_C001.GRD_CD → TB_B001.CUST_GRD`(화살표 라벨 고객등록·PR_LOAD_B001), `(화면입력)` 회색·배지 없음, TOT_AMT 흐름에서 TB_A001·TB_A002 `원천 미등록`, 순환 시 멈춤
- (3) 브라우저 확인: 로직 없을 때 `아직 등록된 로직이 없습니다.` / 키 없이 분석 → `분석에 실패했습니다.`(로그에 원문 없음) / 저장소에 예시 기대 매핑을 넣고 화면 2 목록(매핑 5건·4건), 화면 1 CUST_GRD 흐름도·TOT_AMT 미등록 배지 2개
- (2) 브라우저 확인(가짜 데이터, 콘솔 오류 없음): 화면 1 `cust_grd` 검색 → `TB_B001.CUST_GRD` 선택 → 흐름도·미등록 배지·상세 패널 / 화면 2 `?table=TB_A001` 안내, 수정 → 분석 → 저장 알림 `저장되었습니다. 매핑 5건` / 화면 3 고객등록 영향도 결과·주황 경고, 간소화 제안 좌우 비교·변경 표

## 추가한 패키지
<!-- 이름과 이유 -->
- next, react, react-dom — 프레임워크
- typescript, @types/node, @types/react, @types/react-dom — 타입
- tailwindcss, @tailwindcss/postcss — 스타일
- zod — AI 응답 검사(CLAUDE.md 스택)
- @xyflow/react 13.0.3, @dagrejs/dagre 3.1.4 — 흐름도 그리기·자동 배치(CLAUDE.md 스택)
- @anthropic-ai/sdk 1.18.0 — AI 호출(CLAUDE.md 스택)
- fake-indexeddb(dev) — Node에서 저장소 읽기·쓰기 확인용(`scripts/check-store.mts`)
- (제거) prisma, @prisma/client, @prisma/adapter-pg, pg, @types/pg, dotenv — DB 서버를 쓰지 않기로 해서 제거
