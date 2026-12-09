# CLAUDE.md — 개발 원칙

이 파일은 작업을 시작하기 전에 항상 읽는다. 제품 내용은 `PRD.md`, 진행 상황은 `current_status.md`, 테스트 데이터는 `examples.md`에 있다.

## 0. 작업 시작·종료 규칙

- **매 개발을 다시 시작할 때 `current_status.md`를 읽고 시작하고, 업데이트가 필요할 때마다 `current_status.md`를 업데이트한다.**
- 한 번에 PRD의 개발 단계 하나만 진행한다. 단계가 끝나면 완료 기준을 확인하고 `current_status.md`에 기록한 뒤 다음 단계로 넘어간다.
- PRD에 없는 기능·화면을 임의로 추가하지 않는다. 필요해 보이면 먼저 사용자에게 묻는다.
- 결정이 필요한데 PRD에 답이 없으면, 가장 단순한 쪽으로 정하고 `current_status.md`의 "임의 결정"에 적는다.

## 1. 기술 스택 ※ 임의 결정

| 구분 | 선택 | 이유 |
|---|---|---|
| 프레임워크 | Next.js (App Router) + TypeScript | Vercel 배포에 가장 잘 맞음 |
| 스타일 | Tailwind CSS | 포멀한 화면을 빠르게 구성 |
| 저장소 | 브라우저 IndexedDB (`lib/store.ts`) ※ 2026-12-09 변경 | 사용자 요청으로 DB 서버를 쓰지 않음. 별도 설정 없이 Vercel에서 동작. 데이터는 사용하는 브라우저에만 남음 |
| 흐름도 | @xyflow/react (React Flow) + dagre(자동 배치, 왼쪽→오른쪽) | 노드·화살표 그래프 표준 도구 |
| AI | @anthropic-ai/sdk | 매핑 추출·간소화 제안 |
| 검증 | zod | AI 응답 형식 검사 |
| 배포 | GitHub → Vercel | PRD 제약 |

## 2. 폴더 구조

```
app/
  page.tsx              # 화면 1 흐름도
  logic/page.tsx        # 화면 2 로직 등록
  review/page.tsx       # 화면 3 영향도·간소화
  api/                  # 서버 라우트는 AI 호출만 (저장소가 브라우저에 있으므로)
    analyze/route.ts    # AI 매핑 추출 (저장 안 함). 영향도의 수정본 추출에도 사용
    simplify/route.ts   # AI 간소화 제안
components/             # 화면별 컴포넌트 (flow/, logic/, review/), 공통 ui.tsx
lib/
  store.ts              # 브라우저 저장소(IndexedDB): 로직 목록·저장·삭제, 매핑 조회
  ai.ts                 # AI 호출 공통 함수 (서버 전용)
  graph.ts              # 컬럼 검색, 상류·하류 탐색, 영향도 비교 (규칙, 브라우저에서 실행)
  normalize.ts          # 이름 정규화
  types.ts              # 공통 타입
scripts/check-store.mts # 저장소 읽기·쓰기 확인 (npm run check:store)
scripts/check-graph.mts # 흐름도 규칙 확인, examples.md 시나리오 1 (npm run check:graph)
```

## 3. 데이터 구조

IndexedDB 저장소(object store) 2개로 둔다. 이름·필드는 아래 표 그대로.

| 테이블 | 컬럼 | 설명 |
|---|---|---|
| `logic` | id, name, type(`PROCEDURE`/`WAS`/`BATCH`), sql_text, java_text(WAS만, null 허용), created_at, updated_at | 사용자가 등록한 로직 원문 |
| `column_mapping` | id, logic_id(→logic, 삭제 시 함께 삭제), target_table, target_column, source_table, source_column, transform, snippet | 매핑 1행 = 원천 1개 |

- 테이블·컬럼 이름은 저장할 때 **대문자로 통일, 앞뒤 공백 제거**. `SCHEMA.TABLE` 형태는 그대로 둔다. 단 아래 특수 원천의 source_column(값·식·파라미터 이름)은 대소문자를 유지한다.
- 테이블이 아닌 원천은 source_table에 아래 값을 넣는다.
  - `(상수)` — 고정값, SYSDATE, 시퀀스 등. source_column에 값이나 식
  - `(화면입력)` — WAS 화면에서 들어오는 값. source_column에 파라미터 이름
  - `(파라미터)` — 프로시저 입력 파라미터. source_column에 파라미터 이름
- 로직을 다시 저장하면 그 로직의 매핑을 모두 지우고 새로 넣는다(트랜잭션).

## 4. 판단(AI) vs 규칙

- AI는 **매핑 추출**과 **간소화 제안**에만 쓴다. 흐름 연결·그리기·영향 범위 탐색·비교는 반드시 규칙(코드)으로 한다.
- AI는 **서버(API 라우트)에서만** 호출한다. 브라우저에 키를 노출하지 않는다.
- 환경변수: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`(기본값 `claude-sonnet-5-5`).
- AI 응답은 JSON만 받도록 지시하고 zod로 검사한다. 실패 시 1회 재시도, 그래도 실패하면 오류를 화면에 표시한다.
- AI를 쓰는 API 라우트는 `export const maxDuration = 60` 으로 시간 제한을 늘린다.

**매핑 추출 응답 형식**
```json
{
  "mappings": [
    {
      "target_table": "TB_B001",
      "target_column": "TOT_AMT",
      "sources": [{ "table": "TB_A001", "column": "AMT" }],
      "transform": "SUM(AMT) GROUP BY CUST_ID",
      "snippet": "INSERT INTO TB_B001 ... SUM(A.AMT) ..."
    }
  ]
}
```
- `sources` 하나마다 `column_mapping` 1행으로 펼쳐 저장한다.

**간소화 제안 응답 형식**
```json
{ "suggested_code": "...", "changes": [{ "before": "...", "after": "...", "reason": "..." }] }
```

## 5. 그래프 규칙

- 노드 = `테이블.컬럼`, 화살표 = 원천 → 대상, 라벨 = 로직 이름.
- 원천 방향 탐색: 선택 컬럼에서 `target = 현재` 인 매핑을 따라 재귀. 이미 방문한 노드는 다시 가지 않는다(순환 방지).
- 하류 탐색(영향도): `source = 현재` 인 매핑을 따라 재귀, 단계 수를 함께 기록.
- 영향도 비교 키: `(target_table, target_column)`. 원천 집합이나 transform이 다르면 "변경".

## 6. 코딩 규칙

- 화면 문구는 모두 한국어, PRD에 적힌 문구를 그대로 쓴다.
- 컴포넌트·함수는 작게 나누고, 이름은 영어로 의미가 드러나게 짓는다.
- 사용자 입력과 AI 응답은 화면에 텍스트로만 표시한다(HTML로 넣지 않는다).
- `alert`/`confirm` 대신 화면 안의 알림·확인 상자를 쓴다.
- 새 패키지는 꼭 필요할 때만 추가하고 `current_status.md`에 적는다.

## 7. 가드레일

- `.env*` 파일은 커밋하지 않는다. `.gitignore`에 `.env*`(단 `.env.example` 제외)를 넣고 `.env.example`에 변수 이름만 둔다.
- `.env`를 읽을 때 BOM은 무시한다. 직접 읽는 코드가 있다면 앞의 `﻿`를 제거한다.
- 모든 설정·JSON 파일은 BOM 없는 UTF-8로 저장한다.
- 사용자가 붙여넣은 로직 원문을 로그(console)에 찍지 않는다.
- 저장소를 지우거나 데이터를 대량 삭제하는 작업은 사용자 확인 없이 하지 않는다.
- 동작하던 기능을 고칠 때는 고치기 전에 examples.md 예시로 결과를 확인하고, 고친 뒤 같은 결과가 나오는지 다시 확인한다. 저장소를 고쳤으면 `npm run check:store`도 다시 돌린다.
