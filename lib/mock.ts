// 화면 3(영향도·간소화)용 가짜 데이터. (4)·(5)단계에서 교체한다. examples.md 예시 기반.
import type { ImpactResult, LogicDetail, SimplifyResult } from "@/lib/types";

const EXAMPLE1_SQL = `CREATE OR REPLACE PROCEDURE PR_LOAD_B001 (P_BASE_DT IN VARCHAR2) IS
BEGIN
  DELETE FROM TB_B001 WHERE BASE_DT = P_BASE_DT;

  INSERT INTO TB_B001 (BASE_DT, CUST_ID, TOT_AMT, CUST_GRD)
  SELECT P_BASE_DT,
         A.CUST_ID,
         SUM(A.AMT),
         NVL(C.GRD_CD, '99')
    FROM TB_A001 A
    LEFT JOIN TB_C001 C ON C.CUST_ID = A.CUST_ID
   WHERE A.TRX_DT = P_BASE_DT
   GROUP BY A.CUST_ID, C.GRD_CD;

  UPDATE TB_B001 B
     SET B.TOT_AMT = B.TOT_AMT - (SELECT NVL(SUM(R.AMT),0) FROM TB_A002 R
                                   WHERE R.CUST_ID = B.CUST_ID AND R.RTN_DT = P_BASE_DT)
   WHERE B.BASE_DT = P_BASE_DT;
  COMMIT;
END;`;

const EXAMPLE2_SQL = `<insert id="insertCust">
  INSERT INTO TB_C001 (CUST_ID, CUST_NM, GRD_CD, REG_DT)
  VALUES (#{custId}, #{custNm}, #{grdCd}, SYSDATE)
</insert>`;

const EXAMPLE2_JAVA = `public void registerCust(CustDto dto) {
    String grd = dto.getAge() >= 60 ? "S" : "N";
    dto.setGrdCd(grd);
    custMapper.insertCust(dto);
}`;

export const MOCK_LOGIC_DETAILS: LogicDetail[] = [
  { id: 1, name: "PR_LOAD_B001", type: "BATCH", sqlText: EXAMPLE1_SQL, javaText: null },
  { id: 2, name: "고객등록", type: "WAS", sqlText: EXAMPLE2_SQL, javaText: EXAMPLE2_JAVA },
];

export const MOCK_IMPACT: ImpactResult = {
  changed: [
    { kind: "변경", target: "TB_C001.GRD_CD", before: "(화면입력).age / 60 이상 'S', 아니면 'N'", after: "(화면입력).age / 65 이상 'S', 아니면 'N'" },
  ],
  impacted: [{ target: "TB_B001.CUST_GRD", logicName: "PR_LOAD_B001", depth: 1 }],
};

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
