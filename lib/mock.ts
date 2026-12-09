// 화면 3 간소화 탭용 가짜 데이터. (5)단계에서 /api/simplify로 교체한다. examples.md 예시 1 기반.
import type { SimplifyResult } from "@/lib/types";

export const MOCK_SIMPLIFY: SimplifyResult = {
  suggestedCode: `CREATE OR REPLACE PROCEDURE PR_LOAD_B001 (P_BASE_DT IN VARCHAR2) IS
BEGIN
  DELETE FROM TB_B001 WHERE BASE_DT = P_BASE_DT;

  INSERT INTO TB_B001 (BASE_DT, CUST_ID, TOT_AMT, CUST_GRD)
  SELECT P_BASE_DT,
         A.CUST_ID,
         SUM(A.AMT) - NVL(MAX(R.RTN_AMT), 0),
         NVL(C.GRD_CD, '99')
    FROM TB_A001 A
    LEFT JOIN TB_C001 C ON C.CUST_ID = A.CUST_ID
    LEFT JOIN (SELECT CUST_ID, SUM(AMT) AS RTN_AMT
                 FROM TB_A002
                WHERE RTN_DT = P_BASE_DT
                GROUP BY CUST_ID) R ON R.CUST_ID = A.CUST_ID
   WHERE A.TRX_DT = P_BASE_DT
   GROUP BY A.CUST_ID, C.GRD_CD;
  COMMIT;
END;`,
  changes: [
    {
      before: "INSERT 후 UPDATE로 반품 금액을 다시 차감",
      after: "INSERT ... SELECT 안에서 반품 합계를 조인해 한 번에 계산",
      reason: "같은 행을 두 번 읽고 쓰는 작업을 한 번으로 줄인다.",
    },
  ],
};
