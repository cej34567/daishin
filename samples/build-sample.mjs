// 복잡한 흐름 확인용 예시 로직 30개 (가상, 이름은 가림 처리된 형태)
// 실행: node samples/build-sample.mjs → samples/complex-queries.md, samples/complex-seed.json 생성
// 매핑은 /api/analyze 지시 규칙대로 사람이 직접 작성한 "기대 매핑"이다 (AI 분석 결과 아님).
import { writeFileSync } from "node:fs";

const P = "(파라미터)", S = "(화면입력)", C = "(상수)";

// [대상테이블, 대상컬럼, 원천테이블, 원천컬럼, 가공]
const L = [];
function logic(name, type, sql, mappings, java = null) {
  L.push({ name, type, sql, java, mappings });
}

// ───────── 0단계: 화면(WAS)·외부 수신 ─────────
logic("고객가입", "WAS", `<insert id="insertCust">
  INSERT INTO TB_CUST (CUST_ID, CUST_NM, BIRTH_DT, GENDER_CD, CUST_GRD, BRANCH_CD, JOIN_DT)
  VALUES (SQ_CUST.NEXTVAL, #{custNm}, #{birthDt}, #{genderCd}, 'N', #{branchCd}, SYSDATE)
</insert>`, [
  ["TB_CUST", "CUST_ID", C, "SQ_CUST.NEXTVAL", "시퀀스 채번"],
  ["TB_CUST", "CUST_NM", S, "custNm", ""],
  ["TB_CUST", "BIRTH_DT", S, "birthDt", ""],
  ["TB_CUST", "GENDER_CD", S, "genderCd", ""],
  ["TB_CUST", "CUST_GRD", C, "'N'", "가입 시 일반 등급"],
  ["TB_CUST", "BRANCH_CD", S, "branchCd", ""],
  ["TB_CUST", "JOIN_DT", C, "SYSDATE", ""],
], `public void join(CustDto dto) {
    dto.setBranchCd(loginUser.getBranchCd());
    custMapper.insertCust(dto);
}`);

logic("고객등급변경", "WAS", `<update id="updateCustGrd">
  UPDATE TB_CUST SET CUST_GRD = #{grdCd} WHERE CUST_ID = #{custId}
</update>`, [
  ["TB_CUST", "CUST_GRD", S, "grdCd", "상담원 수동 변경"],
], `public void changeGrade(String custId, String grdCd) {
    custMapper.updateCustGrd(Map.of("custId", custId, "grdCd", grdCd));
}`);

logic("계좌개설", "WAS", `<insert id="insertAcct">
  INSERT INTO TB_ACCT (ACCT_NO, CUST_ID, PROD_CD, OPEN_DT, ACCT_STAT_CD, BAL_AMT)
  VALUES (FN_NEW_ACCT_NO(#{prodCd}), #{custId}, #{prodCd}, SYSDATE, '01', 0)
</insert>`, [
  ["TB_ACCT", "ACCT_NO", S, "prodCd", "FN_NEW_ACCT_NO(상품코드)로 채번"],
  ["TB_ACCT", "CUST_ID", S, "custId", ""],
  ["TB_ACCT", "PROD_CD", S, "prodCd", ""],
  ["TB_ACCT", "OPEN_DT", C, "SYSDATE", ""],
  ["TB_ACCT", "ACCT_STAT_CD", C, "'01'", "정상"],
  ["TB_ACCT", "BAL_AMT", C, "0", "개설 시 잔액 0"],
], `public void open(AcctDto dto) {
    acctMapper.insertAcct(dto);
}`);

logic("상품등록", "WAS", `<insert id="insertProd">
  INSERT INTO TB_PROD (PROD_CD, PROD_NM, PROD_TYPE_CD, INT_RATE)
  VALUES (#{prodCd}, #{prodNm}, #{prodTypeCd}, #{intRate} / 100)
</insert>`, [
  ["TB_PROD", "PROD_CD", S, "prodCd", ""],
  ["TB_PROD", "PROD_NM", S, "prodNm", ""],
  ["TB_PROD", "PROD_TYPE_CD", S, "prodTypeCd", ""],
  ["TB_PROD", "INT_RATE", S, "intRate", "화면 % 값을 100으로 나눔"],
], `public void register(ProdDto dto) { prodMapper.insertProd(dto); }`);

logic("지점등록", "WAS", `<insert id="insertBranch">
  INSERT INTO TB_BRANCH (BRANCH_CD, BRANCH_NM, REGION_CD)
  VALUES (#{branchCd}, #{branchNm}, #{regionCd})
</insert>`, [
  ["TB_BRANCH", "BRANCH_CD", S, "branchCd", ""],
  ["TB_BRANCH", "BRANCH_NM", S, "branchNm", ""],
  ["TB_BRANCH", "REGION_CD", S, "regionCd", ""],
], `public void register(BranchDto dto) { branchMapper.insertBranch(dto); }`);

logic("PR_LOAD_TRX", "BATCH", `CREATE OR REPLACE PROCEDURE PR_LOAD_TRX (P_BASE_DT IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_TRX (TRX_ID, ACCT_NO, TRX_DT, TRX_TYPE_CD, TRX_AMT, CHANNEL_CD)
  SELECT E.TRX_SEQ, E.ACCT_NO, TO_DATE(E.TRX_YMD, 'YYYYMMDD'),
         DECODE(E.IO_GB, 'I', '10', 'O', '20', '99'),
         CASE WHEN E.IO_GB = 'O' THEN -E.AMT ELSE E.AMT END,
         NVL(E.CHNL, 'BR')
    FROM TB_EXT_TRX E
   WHERE E.TRX_YMD = P_BASE_DT;
  COMMIT;
END;`, [
  ["TB_TRX", "TRX_ID", "TB_EXT_TRX", "TRX_SEQ", ""],
  ["TB_TRX", "ACCT_NO", "TB_EXT_TRX", "ACCT_NO", ""],
  ["TB_TRX", "TRX_DT", "TB_EXT_TRX", "TRX_YMD", "TO_DATE(TRX_YMD)"],
  ["TB_TRX", "TRX_TYPE_CD", "TB_EXT_TRX", "IO_GB", "DECODE: I→10 입금, O→20 출금"],
  ["TB_TRX", "TRX_AMT", "TB_EXT_TRX", "AMT", "출금이면 음수"],
  ["TB_TRX", "TRX_AMT", "TB_EXT_TRX", "IO_GB", "출금이면 음수"],
  ["TB_TRX", "CHANNEL_CD", "TB_EXT_TRX", "CHNL", "NVL(CHNL,'BR')"],
]);

logic("PR_LOAD_CARD", "BATCH", `CREATE OR REPLACE PROCEDURE PR_LOAD_CARD (P_BASE_DT IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_CARD_USE (CARD_NO, CUST_ID, USE_DT, USE_AMT, MCC_CD)
  SELECT E.CARD_NO, M.CUST_ID, TO_DATE(E.APPR_YMD, 'YYYYMMDD'),
         E.APPR_AMT - NVL(E.CNCL_AMT, 0), E.MCC
    FROM TB_EXT_CARD E
    JOIN TB_CARD_MST M ON M.CARD_NO = E.CARD_NO
   WHERE E.APPR_YMD = P_BASE_DT;
  COMMIT;
END;`, [
  ["TB_CARD_USE", "CARD_NO", "TB_EXT_CARD", "CARD_NO", ""],
  ["TB_CARD_USE", "CUST_ID", "TB_CARD_MST", "CUST_ID", "카드번호로 카드원장 조인"],
  ["TB_CARD_USE", "USE_DT", "TB_EXT_CARD", "APPR_YMD", "TO_DATE"],
  ["TB_CARD_USE", "USE_AMT", "TB_EXT_CARD", "APPR_AMT", "승인금액 - 취소금액"],
  ["TB_CARD_USE", "USE_AMT", "TB_EXT_CARD", "CNCL_AMT", "승인금액 - 취소금액"],
  ["TB_CARD_USE", "MCC_CD", "TB_EXT_CARD", "MCC", ""],
]);

logic("PR_UPD_ACCT_BAL", "BATCH", `CREATE OR REPLACE PROCEDURE PR_UPD_ACCT_BAL (P_BASE_DT IN VARCHAR2) IS
BEGIN
  UPDATE TB_ACCT A
     SET A.BAL_AMT = A.BAL_AMT + (SELECT NVL(SUM(T.TRX_AMT), 0) FROM TB_TRX T
                                   WHERE T.ACCT_NO = A.ACCT_NO
                                     AND T.TRX_DT = TO_DATE(P_BASE_DT, 'YYYYMMDD'));
  COMMIT;
END;`, [
  ["TB_ACCT", "BAL_AMT", "TB_ACCT", "BAL_AMT", "전일 잔액 + 당일 거래 합계"],
  ["TB_ACCT", "BAL_AMT", "TB_TRX", "TRX_AMT", "SUM(TRX_AMT) 계좌별"],
]);

// ───────── 1단계: 일 집계 ─────────
logic("PR_D_ACCT_BAL", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_ACCT_BAL (P_BASE_DT IN VARCHAR2) IS
BEGIN
  DELETE FROM TB_D_ACCT_BAL WHERE BASE_DT = P_BASE_DT;
  INSERT INTO TB_D_ACCT_BAL (BASE_DT, ACCT_NO, CUST_ID, BAL_AMT, IN_AMT, OUT_AMT)
  SELECT P_BASE_DT, A.ACCT_NO, A.CUST_ID, A.BAL_AMT,
         NVL(SUM(CASE WHEN T.TRX_TYPE_CD = '10' THEN T.TRX_AMT END), 0),
         NVL(SUM(CASE WHEN T.TRX_TYPE_CD = '20' THEN -T.TRX_AMT END), 0)
    FROM TB_ACCT A
    LEFT JOIN TB_TRX T ON T.ACCT_NO = A.ACCT_NO AND T.TRX_DT = TO_DATE(P_BASE_DT, 'YYYYMMDD')
   WHERE A.ACCT_STAT_CD <> '99'
   GROUP BY A.ACCT_NO, A.CUST_ID, A.BAL_AMT;
  COMMIT;
END;`, [
  ["TB_D_ACCT_BAL", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_ACCT_BAL", "ACCT_NO", "TB_ACCT", "ACCT_NO", ""],
  ["TB_D_ACCT_BAL", "CUST_ID", "TB_ACCT", "CUST_ID", ""],
  ["TB_D_ACCT_BAL", "BAL_AMT", "TB_ACCT", "BAL_AMT", ""],
  ["TB_D_ACCT_BAL", "IN_AMT", "TB_TRX", "TRX_AMT", "입금(10) 합계"],
  ["TB_D_ACCT_BAL", "IN_AMT", "TB_TRX", "TRX_TYPE_CD", "입금(10) 합계"],
  ["TB_D_ACCT_BAL", "OUT_AMT", "TB_TRX", "TRX_AMT", "출금(20) 합계, 양수로"],
  ["TB_D_ACCT_BAL", "OUT_AMT", "TB_TRX", "TRX_TYPE_CD", "출금(20) 합계, 양수로"],
]);

logic("PR_D_TRX_SUM", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_TRX_SUM (P_BASE_DT IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_D_TRX_SUM (BASE_DT, CUST_ID, CHANNEL_CD, TRX_CNT, TRX_AMT)
  SELECT P_BASE_DT, A.CUST_ID, T.CHANNEL_CD, COUNT(*), SUM(ABS(T.TRX_AMT))
    FROM TB_TRX T
    JOIN TB_ACCT A ON A.ACCT_NO = T.ACCT_NO
   WHERE T.TRX_DT = TO_DATE(P_BASE_DT, 'YYYYMMDD')
   GROUP BY A.CUST_ID, T.CHANNEL_CD;
  COMMIT;
END;`, [
  ["TB_D_TRX_SUM", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_TRX_SUM", "CUST_ID", "TB_ACCT", "CUST_ID", "계좌번호로 고객 조인"],
  ["TB_D_TRX_SUM", "CHANNEL_CD", "TB_TRX", "CHANNEL_CD", ""],
  ["TB_D_TRX_SUM", "TRX_CNT", "TB_TRX", "TRX_ID", "COUNT(*) 고객·채널별"],
  ["TB_D_TRX_SUM", "TRX_AMT", "TB_TRX", "TRX_AMT", "SUM(ABS(TRX_AMT))"],
]);

logic("PR_D_CARD_SUM", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_CARD_SUM (P_BASE_DT IN VARCHAR2) IS
BEGIN
  MERGE INTO TB_D_CARD_SUM D
  USING (SELECT CUST_ID, COUNT(*) CNT, SUM(USE_AMT) AMT
           FROM TB_CARD_USE WHERE USE_DT = TO_DATE(P_BASE_DT, 'YYYYMMDD')
          GROUP BY CUST_ID) U
     ON (D.BASE_DT = P_BASE_DT AND D.CUST_ID = U.CUST_ID)
   WHEN MATCHED THEN UPDATE SET D.USE_CNT = U.CNT, D.USE_AMT = U.AMT
   WHEN NOT MATCHED THEN INSERT (BASE_DT, CUST_ID, USE_CNT, USE_AMT)
        VALUES (P_BASE_DT, U.CUST_ID, U.CNT, U.AMT);
  COMMIT;
END;`, [
  ["TB_D_CARD_SUM", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_CARD_SUM", "CUST_ID", "TB_CARD_USE", "CUST_ID", ""],
  ["TB_D_CARD_SUM", "USE_CNT", "TB_CARD_USE", "CARD_NO", "COUNT(*) 고객별"],
  ["TB_D_CARD_SUM", "USE_AMT", "TB_CARD_USE", "USE_AMT", "SUM 고객별"],
]);

logic("PR_D_CUST_SNAP", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_CUST_SNAP (P_BASE_DT IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_D_CUST_SNAP (BASE_DT, CUST_ID, CUST_GRD, AGE, BRANCH_CD, REGION_CD)
  SELECT P_BASE_DT, C.CUST_ID, C.CUST_GRD,
         TRUNC(MONTHS_BETWEEN(TO_DATE(P_BASE_DT, 'YYYYMMDD'), C.BIRTH_DT) / 12),
         C.BRANCH_CD, NVL(B.REGION_CD, 'ZZ')
    FROM TB_CUST C
    LEFT JOIN TB_BRANCH B ON B.BRANCH_CD = C.BRANCH_CD;
  COMMIT;
END;`, [
  ["TB_D_CUST_SNAP", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_CUST_SNAP", "CUST_ID", "TB_CUST", "CUST_ID", ""],
  ["TB_D_CUST_SNAP", "CUST_GRD", "TB_CUST", "CUST_GRD", ""],
  ["TB_D_CUST_SNAP", "AGE", "TB_CUST", "BIRTH_DT", "기준일 기준 만 나이"],
  ["TB_D_CUST_SNAP", "AGE", P, "P_BASE_DT", "기준일 기준 만 나이"],
  ["TB_D_CUST_SNAP", "BRANCH_CD", "TB_CUST", "BRANCH_CD", ""],
  ["TB_D_CUST_SNAP", "REGION_CD", "TB_BRANCH", "REGION_CD", "NVL(REGION_CD,'ZZ')"],
]);

logic("PR_D_PROD_BAL", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_PROD_BAL (P_BASE_DT IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_D_PROD_BAL (BASE_DT, PROD_CD, PROD_TYPE_CD, BAL_AMT, ACCT_CNT)
  SELECT P_BASE_DT, A.PROD_CD, P.PROD_TYPE_CD, SUM(D.BAL_AMT), COUNT(DISTINCT D.ACCT_NO)
    FROM TB_D_ACCT_BAL D
    JOIN TB_ACCT A ON A.ACCT_NO = D.ACCT_NO
    JOIN TB_PROD P ON P.PROD_CD = A.PROD_CD
   WHERE D.BASE_DT = P_BASE_DT
   GROUP BY A.PROD_CD, P.PROD_TYPE_CD;
  COMMIT;
END;`, [
  ["TB_D_PROD_BAL", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_PROD_BAL", "PROD_CD", "TB_ACCT", "PROD_CD", ""],
  ["TB_D_PROD_BAL", "PROD_TYPE_CD", "TB_PROD", "PROD_TYPE_CD", ""],
  ["TB_D_PROD_BAL", "BAL_AMT", "TB_D_ACCT_BAL", "BAL_AMT", "SUM 상품별"],
  ["TB_D_PROD_BAL", "ACCT_CNT", "TB_D_ACCT_BAL", "ACCT_NO", "COUNT(DISTINCT) 상품별"],
]);

logic("PR_D_INT", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_INT (P_BASE_DT IN VARCHAR2) IS
BEGIN
  MERGE INTO TB_D_INT I
  USING (SELECT D.ACCT_NO, ROUND(D.BAL_AMT * P.INT_RATE / 365) INT_AMT
           FROM TB_D_ACCT_BAL D
           JOIN TB_ACCT A ON A.ACCT_NO = D.ACCT_NO
           JOIN TB_PROD P ON P.PROD_CD = A.PROD_CD
          WHERE D.BASE_DT = P_BASE_DT AND D.BAL_AMT > 0) S
     ON (I.BASE_DT = P_BASE_DT AND I.ACCT_NO = S.ACCT_NO)
   WHEN MATCHED THEN UPDATE SET I.INT_AMT = S.INT_AMT
   WHEN NOT MATCHED THEN INSERT (BASE_DT, ACCT_NO, INT_AMT) VALUES (P_BASE_DT, S.ACCT_NO, S.INT_AMT);
  COMMIT;
END;`, [
  ["TB_D_INT", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_INT", "ACCT_NO", "TB_D_ACCT_BAL", "ACCT_NO", ""],
  ["TB_D_INT", "INT_AMT", "TB_D_ACCT_BAL", "BAL_AMT", "ROUND(잔액 × 금리 / 365)"],
  ["TB_D_INT", "INT_AMT", "TB_PROD", "INT_RATE", "ROUND(잔액 × 금리 / 365)"],
]);

logic("PR_D_FEE", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_FEE (P_BASE_DT IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_D_FEE (BASE_DT, ACCT_NO, FEE_AMT)
  SELECT P_BASE_DT, T.ACCT_NO,
         SUM(CASE WHEN P.PROD_TYPE_CD = 'D' AND T.CHANNEL_CD = 'ATM' THEN 500
                  WHEN T.TRX_TYPE_CD = '20' THEN ROUND(ABS(T.TRX_AMT) * 0.001)
                  ELSE 0 END)
    FROM TB_TRX T
    JOIN TB_ACCT A ON A.ACCT_NO = T.ACCT_NO
    JOIN TB_PROD P ON P.PROD_CD = A.PROD_CD
   WHERE T.TRX_DT = TO_DATE(P_BASE_DT, 'YYYYMMDD')
   GROUP BY T.ACCT_NO;
  COMMIT;
END;`, [
  ["TB_D_FEE", "BASE_DT", P, "P_BASE_DT", ""],
  ["TB_D_FEE", "ACCT_NO", "TB_TRX", "ACCT_NO", ""],
  ["TB_D_FEE", "FEE_AMT", "TB_PROD", "PROD_TYPE_CD", "예금(D)+ATM 500원, 출금 0.1%"],
  ["TB_D_FEE", "FEE_AMT", "TB_TRX", "CHANNEL_CD", "예금(D)+ATM 500원, 출금 0.1%"],
  ["TB_D_FEE", "FEE_AMT", "TB_TRX", "TRX_TYPE_CD", "예금(D)+ATM 500원, 출금 0.1%"],
  ["TB_D_FEE", "FEE_AMT", "TB_TRX", "TRX_AMT", "예금(D)+ATM 500원, 출금 0.1%"],
]);

logic("PR_D_DORMANT", "BATCH", `CREATE OR REPLACE PROCEDURE PR_D_DORMANT (P_BASE_DT IN VARCHAR2) IS
BEGIN
  UPDATE TB_ACCT A
     SET A.ACCT_STAT_CD = '09'
   WHERE A.ACCT_STAT_CD = '01'
     AND NOT EXISTS (SELECT 1 FROM TB_D_ACCT_BAL D
                      WHERE D.ACCT_NO = A.ACCT_NO
                        AND D.BASE_DT > TO_CHAR(ADD_MONTHS(TO_DATE(P_BASE_DT,'YYYYMMDD'), -12), 'YYYYMMDD')
                        AND (D.IN_AMT > 0 OR D.OUT_AMT > 0));
  COMMIT;
END;`, [
  ["TB_ACCT", "ACCT_STAT_CD", C, "'09'", "1년 무거래 계좌 휴면 처리 (조건: TB_D_ACCT_BAL.IN_AMT/OUT_AMT)"],
]);

// ───────── 2단계: 월 집계 ─────────
logic("PR_M_CUST_SUM", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_CUST_SUM (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_CUST_SUM (BASE_YM, CUST_ID, AVG_BAL, TRX_AMT, CARD_AMT, INT_AMT)
  SELECT P_BASE_YM, B.CUST_ID, B.AVG_BAL, NVL(T.AMT, 0), NVL(C.AMT, 0), NVL(I.AMT, 0)
    FROM (SELECT CUST_ID, AVG(DAY_BAL) AVG_BAL
            FROM (SELECT CUST_ID, BASE_DT, SUM(BAL_AMT) DAY_BAL FROM TB_D_ACCT_BAL
                   WHERE BASE_DT LIKE P_BASE_YM || '%' GROUP BY CUST_ID, BASE_DT)
           GROUP BY CUST_ID) B
    LEFT JOIN (SELECT CUST_ID, SUM(TRX_AMT) AMT FROM TB_D_TRX_SUM
                WHERE BASE_DT LIKE P_BASE_YM || '%' GROUP BY CUST_ID) T ON T.CUST_ID = B.CUST_ID
    LEFT JOIN (SELECT CUST_ID, SUM(USE_AMT) AMT FROM TB_D_CARD_SUM
                WHERE BASE_DT LIKE P_BASE_YM || '%' GROUP BY CUST_ID) C ON C.CUST_ID = B.CUST_ID
    LEFT JOIN (SELECT A.CUST_ID, SUM(I.INT_AMT) AMT FROM TB_D_INT I JOIN TB_ACCT A ON A.ACCT_NO = I.ACCT_NO
                WHERE I.BASE_DT LIKE P_BASE_YM || '%' GROUP BY A.CUST_ID) I ON I.CUST_ID = B.CUST_ID;
  COMMIT;
END;`, [
  ["TB_M_CUST_SUM", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_CUST_SUM", "CUST_ID", "TB_D_ACCT_BAL", "CUST_ID", ""],
  ["TB_M_CUST_SUM", "AVG_BAL", "TB_D_ACCT_BAL", "BAL_AMT", "일별 고객 잔액 합계의 월 평균"],
  ["TB_M_CUST_SUM", "TRX_AMT", "TB_D_TRX_SUM", "TRX_AMT", "월 합계"],
  ["TB_M_CUST_SUM", "CARD_AMT", "TB_D_CARD_SUM", "USE_AMT", "월 합계"],
  ["TB_M_CUST_SUM", "INT_AMT", "TB_D_INT", "INT_AMT", "월 합계(계좌→고객)"],
]);

logic("PR_M_CUST_GRD", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_CUST_GRD (P_BASE_YM IN VARCHAR2) IS
BEGIN
  UPDATE TB_CUST C
     SET C.CUST_GRD = (SELECT CASE WHEN S.AVG_BAL >= 100000000 THEN 'V'
                                   WHEN S.AVG_BAL >= 10000000 OR S.CARD_AMT >= 3000000 THEN 'G'
                                   ELSE 'N' END
                         FROM TB_M_CUST_SUM S
                        WHERE S.BASE_YM = P_BASE_YM AND S.CUST_ID = C.CUST_ID)
   WHERE EXISTS (SELECT 1 FROM TB_M_CUST_SUM S WHERE S.BASE_YM = P_BASE_YM AND S.CUST_ID = C.CUST_ID);
  COMMIT;
END;`, [
  ["TB_CUST", "CUST_GRD", "TB_M_CUST_SUM", "AVG_BAL", "평잔 1억↑ V, 1천만↑ 또는 카드 300만↑ G, 그 외 N"],
  ["TB_CUST", "CUST_GRD", "TB_M_CUST_SUM", "CARD_AMT", "평잔 1억↑ V, 1천만↑ 또는 카드 300만↑ G, 그 외 N"],
]);

logic("PR_M_SEG", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_SEG (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_SEG (BASE_YM, CUST_ID, SEG_CD, LIFE_STAGE)
  SELECT P_BASE_YM, S.CUST_ID,
         CASE WHEN S.CUST_GRD = 'V' THEN 'S1'
              WHEN M.CARD_AMT > M.TRX_AMT THEN 'S2'
              ELSE 'S3' END,
         CASE WHEN S.AGE < 30 THEN 'YOUNG' WHEN S.AGE < 60 THEN 'MID' ELSE 'SENIOR' END
           || '_' || C.GENDER_CD
    FROM TB_D_CUST_SNAP S
    JOIN TB_M_CUST_SUM M ON M.CUST_ID = S.CUST_ID AND M.BASE_YM = P_BASE_YM
    JOIN TB_CUST C ON C.CUST_ID = S.CUST_ID
   WHERE S.BASE_DT = TO_CHAR(LAST_DAY(TO_DATE(P_BASE_YM, 'YYYYMM')), 'YYYYMMDD');
  COMMIT;
END;`, [
  ["TB_M_SEG", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_SEG", "CUST_ID", "TB_D_CUST_SNAP", "CUST_ID", ""],
  ["TB_M_SEG", "SEG_CD", "TB_D_CUST_SNAP", "CUST_GRD", "V면 S1, 카드>거래면 S2, 그 외 S3"],
  ["TB_M_SEG", "SEG_CD", "TB_M_CUST_SUM", "CARD_AMT", "V면 S1, 카드>거래면 S2, 그 외 S3"],
  ["TB_M_SEG", "SEG_CD", "TB_M_CUST_SUM", "TRX_AMT", "V면 S1, 카드>거래면 S2, 그 외 S3"],
  ["TB_M_SEG", "LIFE_STAGE", "TB_D_CUST_SNAP", "AGE", "연령대 + '_' + 성별"],
  ["TB_M_SEG", "LIFE_STAGE", "TB_CUST", "GENDER_CD", "연령대 + '_' + 성별"],
]);

logic("PR_M_BRANCH_PERF", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_BRANCH_PERF (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_BRANCH_PERF (BASE_YM, BRANCH_CD, REGION_CD, CUST_CNT, TOT_BAL, TOT_TRX_AMT)
  SELECT P_BASE_YM, S.BRANCH_CD, S.REGION_CD, COUNT(DISTINCT M.CUST_ID), SUM(M.AVG_BAL), SUM(M.TRX_AMT)
    FROM TB_M_CUST_SUM M
    JOIN TB_D_CUST_SNAP S ON S.CUST_ID = M.CUST_ID
                         AND S.BASE_DT = TO_CHAR(LAST_DAY(TO_DATE(P_BASE_YM, 'YYYYMM')), 'YYYYMMDD')
   WHERE M.BASE_YM = P_BASE_YM
   GROUP BY S.BRANCH_CD, S.REGION_CD;
  COMMIT;
END;`, [
  ["TB_M_BRANCH_PERF", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_BRANCH_PERF", "BRANCH_CD", "TB_D_CUST_SNAP", "BRANCH_CD", ""],
  ["TB_M_BRANCH_PERF", "REGION_CD", "TB_D_CUST_SNAP", "REGION_CD", ""],
  ["TB_M_BRANCH_PERF", "CUST_CNT", "TB_M_CUST_SUM", "CUST_ID", "COUNT(DISTINCT) 지점별"],
  ["TB_M_BRANCH_PERF", "TOT_BAL", "TB_M_CUST_SUM", "AVG_BAL", "SUM 지점별"],
  ["TB_M_BRANCH_PERF", "TOT_TRX_AMT", "TB_M_CUST_SUM", "TRX_AMT", "SUM 지점별"],
]);

logic("PR_M_PROD_PERF", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_PROD_PERF (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_PROD_PERF (BASE_YM, PROD_CD, AVG_BAL, ACCT_CNT, NEW_ACCT_CNT)
  SELECT P_BASE_YM, D.PROD_CD, AVG(D.BAL_AMT), MAX(D.ACCT_CNT),
         (SELECT COUNT(*) FROM TB_ACCT A
           WHERE A.PROD_CD = D.PROD_CD AND TO_CHAR(A.OPEN_DT, 'YYYYMM') = P_BASE_YM)
    FROM TB_D_PROD_BAL D
   WHERE D.BASE_DT LIKE P_BASE_YM || '%'
   GROUP BY D.PROD_CD;
  COMMIT;
END;`, [
  ["TB_M_PROD_PERF", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_PROD_PERF", "PROD_CD", "TB_D_PROD_BAL", "PROD_CD", ""],
  ["TB_M_PROD_PERF", "AVG_BAL", "TB_D_PROD_BAL", "BAL_AMT", "AVG 월간"],
  ["TB_M_PROD_PERF", "ACCT_CNT", "TB_D_PROD_BAL", "ACCT_CNT", "MAX 월간"],
  ["TB_M_PROD_PERF", "NEW_ACCT_CNT", "TB_ACCT", "OPEN_DT", "해당 월 개설 계좌 수"],
]);

logic("PR_M_CHANNEL", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_CHANNEL (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_CHANNEL (BASE_YM, CHANNEL_CD, TRX_CNT, TRX_AMT)
  SELECT P_BASE_YM, CHANNEL_CD, SUM(TRX_CNT), SUM(TRX_AMT)
    FROM TB_D_TRX_SUM
   WHERE BASE_DT LIKE P_BASE_YM || '%'
   GROUP BY CHANNEL_CD;
  COMMIT;
END;`, [
  ["TB_M_CHANNEL", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_CHANNEL", "CHANNEL_CD", "TB_D_TRX_SUM", "CHANNEL_CD", ""],
  ["TB_M_CHANNEL", "TRX_CNT", "TB_D_TRX_SUM", "TRX_CNT", "SUM 채널별"],
  ["TB_M_CHANNEL", "TRX_AMT", "TB_D_TRX_SUM", "TRX_AMT", "SUM 채널별"],
]);

logic("PR_M_PROFIT", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_PROFIT (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_PROFIT (BASE_YM, CUST_ID, INT_AMT, FEE_AMT, PROFIT_AMT)
  SELECT P_BASE_YM, A.CUST_ID, NVL(SUM(I.INT_AMT), 0), NVL(SUM(F.FEE_AMT), 0),
         NVL(SUM(F.FEE_AMT), 0) - NVL(SUM(I.INT_AMT), 0)
    FROM TB_ACCT A
    LEFT JOIN TB_D_INT I ON I.ACCT_NO = A.ACCT_NO AND I.BASE_DT LIKE P_BASE_YM || '%'
    LEFT JOIN TB_D_FEE F ON F.ACCT_NO = A.ACCT_NO AND F.BASE_DT LIKE P_BASE_YM || '%'
   GROUP BY A.CUST_ID;
  COMMIT;
END;`, [
  ["TB_M_PROFIT", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_PROFIT", "CUST_ID", "TB_ACCT", "CUST_ID", ""],
  ["TB_M_PROFIT", "INT_AMT", "TB_D_INT", "INT_AMT", "월 합계"],
  ["TB_M_PROFIT", "FEE_AMT", "TB_D_FEE", "FEE_AMT", "월 합계"],
  ["TB_M_PROFIT", "PROFIT_AMT", "TB_D_FEE", "FEE_AMT", "수수료 - 이자"],
  ["TB_M_PROFIT", "PROFIT_AMT", "TB_D_INT", "INT_AMT", "수수료 - 이자"],
]);

// ───────── 3단계: 리포트 ─────────
logic("PR_R_KPI", "BATCH", `CREATE OR REPLACE PROCEDURE PR_R_KPI (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_R_KPI (BASE_YM, KPI_CD, KPI_VAL)
  SELECT P_BASE_YM, 'K01', SUM(TOT_BAL) FROM TB_M_BRANCH_PERF WHERE BASE_YM = P_BASE_YM
  UNION ALL
  SELECT P_BASE_YM, 'K02', AVG(AVG_BAL) FROM TB_M_PROD_PERF WHERE BASE_YM = P_BASE_YM
  UNION ALL
  SELECT P_BASE_YM, 'K03', SUM(CASE WHEN CHANNEL_CD IN ('MB','IB') THEN TRX_AMT END) / SUM(TRX_AMT)
    FROM TB_M_CHANNEL WHERE BASE_YM = P_BASE_YM
  UNION ALL
  SELECT P_BASE_YM, 'K04', SUM(PROFIT_AMT) FROM TB_M_PROFIT WHERE BASE_YM = P_BASE_YM;
  COMMIT;
END;`, [
  ["TB_R_KPI", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_R_KPI", "KPI_CD", C, "'K01'~'K04'", "KPI 코드 고정값"],
  ["TB_R_KPI", "KPI_VAL", "TB_M_BRANCH_PERF", "TOT_BAL", "K01 총잔액"],
  ["TB_R_KPI", "KPI_VAL", "TB_M_PROD_PERF", "AVG_BAL", "K02 상품 평잔"],
  ["TB_R_KPI", "KPI_VAL", "TB_M_CHANNEL", "TRX_AMT", "K03 비대면 거래 비율"],
  ["TB_R_KPI", "KPI_VAL", "TB_M_CHANNEL", "CHANNEL_CD", "K03 비대면 거래 비율"],
  ["TB_R_KPI", "KPI_VAL", "TB_M_PROFIT", "PROFIT_AMT", "K04 수익 합계"],
]);

logic("PR_R_VIP", "BATCH", `CREATE OR REPLACE PROCEDURE PR_R_VIP (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_R_VIP (BASE_YM, CUST_ID, CUST_NM, SEG_CD, AVG_BAL, BRANCH_NM, PROFIT_AMT)
  SELECT P_BASE_YM, G.CUST_ID, C.CUST_NM, G.SEG_CD, M.AVG_BAL, B.BRANCH_NM, NVL(P.PROFIT_AMT, 0)
    FROM TB_M_SEG G
    JOIN TB_CUST C ON C.CUST_ID = G.CUST_ID
    JOIN TB_M_CUST_SUM M ON M.CUST_ID = G.CUST_ID AND M.BASE_YM = G.BASE_YM
    LEFT JOIN TB_BRANCH B ON B.BRANCH_CD = C.BRANCH_CD
    LEFT JOIN TB_M_PROFIT P ON P.CUST_ID = G.CUST_ID AND P.BASE_YM = G.BASE_YM
   WHERE G.BASE_YM = P_BASE_YM AND G.SEG_CD = 'S1';
  COMMIT;
END;`, [
  ["TB_R_VIP", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_R_VIP", "CUST_ID", "TB_M_SEG", "CUST_ID", "SEG_CD = 'S1' 대상"],
  ["TB_R_VIP", "CUST_NM", "TB_CUST", "CUST_NM", ""],
  ["TB_R_VIP", "SEG_CD", "TB_M_SEG", "SEG_CD", ""],
  ["TB_R_VIP", "AVG_BAL", "TB_M_CUST_SUM", "AVG_BAL", ""],
  ["TB_R_VIP", "BRANCH_NM", "TB_BRANCH", "BRANCH_NM", ""],
  ["TB_R_VIP", "PROFIT_AMT", "TB_M_PROFIT", "PROFIT_AMT", "NVL(PROFIT_AMT,0)"],
]);

logic("PR_R_CHURN", "BATCH", `CREATE OR REPLACE PROCEDURE PR_R_CHURN (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_R_CHURN (BASE_YM, CUST_ID, CHURN_SCORE)
  SELECT P_BASE_YM, M.CUST_ID,
         LEAST(100, 40 * CASE WHEN M.TRX_AMT = 0 THEN 1 ELSE 0 END
                  + 30 * CASE WHEN M.CARD_AMT = 0 THEN 1 ELSE 0 END
                  + 20 * CASE WHEN G.SEG_CD = 'S3' THEN 1 ELSE 0 END
                  + 10 * (SELECT COUNT(*) FROM TB_ACCT A
                           WHERE A.CUST_ID = M.CUST_ID AND A.ACCT_STAT_CD = '09'))
    FROM TB_M_CUST_SUM M
    JOIN TB_M_SEG G ON G.CUST_ID = M.CUST_ID AND G.BASE_YM = M.BASE_YM
   WHERE M.BASE_YM = P_BASE_YM;
  COMMIT;
END;`, [
  ["TB_R_CHURN", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_R_CHURN", "CUST_ID", "TB_M_CUST_SUM", "CUST_ID", ""],
  ["TB_R_CHURN", "CHURN_SCORE", "TB_M_CUST_SUM", "TRX_AMT", "무거래40 + 카드미사용30 + S3 20 + 휴면계좌×10, 최대 100"],
  ["TB_R_CHURN", "CHURN_SCORE", "TB_M_CUST_SUM", "CARD_AMT", "무거래40 + 카드미사용30 + S3 20 + 휴면계좌×10, 최대 100"],
  ["TB_R_CHURN", "CHURN_SCORE", "TB_M_SEG", "SEG_CD", "무거래40 + 카드미사용30 + S3 20 + 휴면계좌×10, 최대 100"],
  ["TB_R_CHURN", "CHURN_SCORE", "TB_ACCT", "ACCT_STAT_CD", "무거래40 + 카드미사용30 + S3 20 + 휴면계좌×10, 최대 100"],
]);

logic("PR_M_CAMPAIGN", "BATCH", `CREATE OR REPLACE PROCEDURE PR_M_CAMPAIGN (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_M_CAMPAIGN (BASE_YM, CUST_ID, OFFER_CD, EXPECT_AMT)
  SELECT P_BASE_YM, R.CUST_ID,
         CASE WHEN R.CHURN_SCORE >= 70 THEN 'RETAIN'
              WHEN G.SEG_CD = 'S2' THEN 'CARD_UP'
              ELSE 'DEPOSIT' END,
         ROUND(M.AVG_BAL * CASE WHEN R.CHURN_SCORE >= 70 THEN 0.05 ELSE 0.02 END)
    FROM TB_R_CHURN R
    JOIN TB_M_SEG G ON G.CUST_ID = R.CUST_ID AND G.BASE_YM = R.BASE_YM
    JOIN TB_M_CUST_SUM M ON M.CUST_ID = R.CUST_ID AND M.BASE_YM = R.BASE_YM
   WHERE R.BASE_YM = P_BASE_YM;
  COMMIT;
END;`, [
  ["TB_M_CAMPAIGN", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_M_CAMPAIGN", "CUST_ID", "TB_R_CHURN", "CUST_ID", ""],
  ["TB_M_CAMPAIGN", "OFFER_CD", "TB_R_CHURN", "CHURN_SCORE", "이탈 70↑ RETAIN, S2 CARD_UP, 그 외 DEPOSIT"],
  ["TB_M_CAMPAIGN", "OFFER_CD", "TB_M_SEG", "SEG_CD", "이탈 70↑ RETAIN, S2 CARD_UP, 그 외 DEPOSIT"],
  ["TB_M_CAMPAIGN", "EXPECT_AMT", "TB_M_CUST_SUM", "AVG_BAL", "평잔 × (이탈 70↑ 5%, 그 외 2%)"],
  ["TB_M_CAMPAIGN", "EXPECT_AMT", "TB_R_CHURN", "CHURN_SCORE", "평잔 × (이탈 70↑ 5%, 그 외 2%)"],
]);

logic("PR_R_CAMP_RES", "BATCH", `CREATE OR REPLACE PROCEDURE PR_R_CAMP_RES (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_R_CAMP_RES (BASE_YM, OFFER_CD, TARGET_CNT, RESP_CNT, RESP_AMT)
  SELECT P_BASE_YM, C.OFFER_CD, COUNT(*),
         COUNT(T.CUST_ID), NVL(SUM(T.TRX_AMT), 0)
    FROM TB_M_CAMPAIGN C
    LEFT JOIN (SELECT CUST_ID, SUM(TRX_AMT) TRX_AMT FROM TB_D_TRX_SUM
                WHERE BASE_DT LIKE TO_CHAR(ADD_MONTHS(TO_DATE(P_BASE_YM,'YYYYMM'),1),'YYYYMM') || '%'
                GROUP BY CUST_ID) T ON T.CUST_ID = C.CUST_ID
   WHERE C.BASE_YM = P_BASE_YM
   GROUP BY C.OFFER_CD;
  COMMIT;
END;`, [
  ["TB_R_CAMP_RES", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_R_CAMP_RES", "OFFER_CD", "TB_M_CAMPAIGN", "OFFER_CD", ""],
  ["TB_R_CAMP_RES", "TARGET_CNT", "TB_M_CAMPAIGN", "CUST_ID", "COUNT(*) 오퍼별"],
  ["TB_R_CAMP_RES", "RESP_CNT", "TB_D_TRX_SUM", "CUST_ID", "다음 달 거래 고객 수"],
  ["TB_R_CAMP_RES", "RESP_AMT", "TB_D_TRX_SUM", "TRX_AMT", "다음 달 거래 금액 합계"],
]);

logic("PR_R_REGION", "BATCH", `CREATE OR REPLACE PROCEDURE PR_R_REGION (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_R_REGION (BASE_YM, REGION_CD, TOT_BAL, CUST_CNT, VIP_CNT)
  SELECT P_BASE_YM, B.REGION_CD, SUM(B.TOT_BAL), SUM(B.CUST_CNT),
         (SELECT COUNT(*) FROM TB_R_VIP V JOIN TB_BRANCH BR ON BR.BRANCH_NM = V.BRANCH_NM
           WHERE V.BASE_YM = P_BASE_YM AND BR.REGION_CD = B.REGION_CD)
    FROM TB_M_BRANCH_PERF B
   WHERE B.BASE_YM = P_BASE_YM
   GROUP BY B.REGION_CD;
  COMMIT;
END;`, [
  ["TB_R_REGION", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_R_REGION", "REGION_CD", "TB_M_BRANCH_PERF", "REGION_CD", ""],
  ["TB_R_REGION", "TOT_BAL", "TB_M_BRANCH_PERF", "TOT_BAL", "SUM 지역별"],
  ["TB_R_REGION", "CUST_CNT", "TB_M_BRANCH_PERF", "CUST_CNT", "SUM 지역별"],
  ["TB_R_REGION", "VIP_CNT", "TB_R_VIP", "CUST_ID", "지역별 VIP 수"],
]);

// ───────── 4단계: 대시보드 ─────────
logic("PR_R_DASH", "BATCH", `CREATE OR REPLACE PROCEDURE PR_R_DASH (P_BASE_YM IN VARCHAR2) IS
BEGIN
  INSERT INTO TB_R_DASH (BASE_YM, REGION_CD, TOT_BAL, VIP_CNT, HIGH_CHURN_CNT, KPI_PROFIT, CAMP_RESP_RATE)
  SELECT P_BASE_YM, R.REGION_CD, R.TOT_BAL, R.VIP_CNT,
         (SELECT COUNT(*) FROM TB_R_CHURN C JOIN TB_D_CUST_SNAP S ON S.CUST_ID = C.CUST_ID
           WHERE C.BASE_YM = P_BASE_YM AND C.CHURN_SCORE >= 70 AND S.REGION_CD = R.REGION_CD),
         (SELECT KPI_VAL FROM TB_R_KPI WHERE BASE_YM = P_BASE_YM AND KPI_CD = 'K04'),
         (SELECT SUM(RESP_CNT) / NULLIF(SUM(TARGET_CNT), 0) FROM TB_R_CAMP_RES WHERE BASE_YM = P_BASE_YM)
    FROM TB_R_REGION R
   WHERE R.BASE_YM = P_BASE_YM;
  COMMIT;
END;`, [
  ["TB_R_DASH", "BASE_YM", P, "P_BASE_YM", ""],
  ["TB_R_DASH", "REGION_CD", "TB_R_REGION", "REGION_CD", ""],
  ["TB_R_DASH", "TOT_BAL", "TB_R_REGION", "TOT_BAL", ""],
  ["TB_R_DASH", "VIP_CNT", "TB_R_REGION", "VIP_CNT", ""],
  ["TB_R_DASH", "HIGH_CHURN_CNT", "TB_R_CHURN", "CHURN_SCORE", "이탈 점수 70↑ 고객 수, 지역별"],
  ["TB_R_DASH", "HIGH_CHURN_CNT", "TB_D_CUST_SNAP", "REGION_CD", "이탈 점수 70↑ 고객 수, 지역별"],
  ["TB_R_DASH", "KPI_PROFIT", "TB_R_KPI", "KPI_VAL", "KPI_CD = 'K04'"],
  ["TB_R_DASH", "CAMP_RESP_RATE", "TB_R_CAMP_RES", "RESP_CNT", "반응 수 / 대상 수"],
  ["TB_R_DASH", "CAMP_RESP_RATE", "TB_R_CAMP_RES", "TARGET_CNT", "반응 수 / 대상 수"],
]);

// ───────── 출력 ─────────
const now = "2026-12-09T00:00:00.000Z";
const seed = L.map((l) => ({
  name: l.name,
  type: l.type,
  sql_text: l.sql,
  java_text: l.java,
  created_at: now,
  updated_at: now,
  mappings: l.mappings.map(([tt, tc, st, sc, tr]) => ({
    target_table: tt, target_column: tc, source_table: st, source_column: sc, transform: tr, snippet: "",
  })),
}));
writeFileSync(new URL("./complex-seed.json", import.meta.url), JSON.stringify(seed, null, 1) + "\n");

const TYPE = { PROCEDURE: "프로시저", WAS: "화면(WAS)", BATCH: "배치" };
let md = `# complex-queries.md — 복잡한 흐름 확인용 예시 로직 ${L.length}개\n\n`;
md += "가상의 예시이며 이름은 가림 처리된 형태입니다. `samples/build-sample.mjs`에서 생성합니다.\n";
md += "매핑은 사람이 작성한 **기대 매핑**입니다. API 키를 넣은 뒤 AI 분석 결과와 비교하는 데 씁니다.\n\n";
md += "흐름: 화면·외부 수신 → 일 집계(TB_D_*) → 월 집계(TB_M_*) → 리포트(TB_R_*) → 대시보드(TB_R_DASH).\n";
md += "`TB_CUST.CUST_GRD`는 월 집계 결과로 다시 갱신되는 순환 흐름입니다.\n\n";
L.forEach((l, i) => {
  md += `## ${i + 1}. ${l.name} (${TYPE[l.type]})\n\n\`\`\`${l.type === "WAS" ? "xml" : "sql"}\n${l.sql}\n\`\`\`\n\n`;
  if (l.java) md += `Java 로직:\n\`\`\`java\n${l.java}\n\`\`\`\n\n`;
  md += "| 대상 | 원천 | 가공 |\n|---|---|---|\n";
  for (const [tt, tc, st, sc, tr] of l.mappings) md += `| ${tt}.${tc} | ${st}.${sc} | ${tr || "—"} |\n`;
  md += "\n";
});
writeFileSync(new URL("./complex-queries.md", import.meta.url), md);
console.log(`logics=${L.length} mappings=${L.reduce((n, l) => n + l.mappings.length, 0)}`);
