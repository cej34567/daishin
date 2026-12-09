# examples.md — 테스트용 예시 로직

가상의 예시이며, 이름은 가림 처리된 형태입니다. 개발 단계 (3)~(5)의 동작 확인에 사용합니다.

## 예시 1 — 배치 프로시저

종류: `배치` / 이름: `PR_LOAD_B001`

```sql
CREATE OR REPLACE PROCEDURE PR_LOAD_B001 (P_BASE_DT IN VARCHAR2) IS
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
END;
```

**기대 매핑**

| 대상 | 원천 |
|---|---|
| TB_B001.BASE_DT | (파라미터).P_BASE_DT |
| TB_B001.CUST_ID | TB_A001.CUST_ID |
| TB_B001.TOT_AMT | TB_A001.AMT, TB_A002.AMT |
| TB_B001.CUST_GRD | TB_C001.GRD_CD |

## 예시 2 — 화면(WAS): MyBatis SQL + Java

종류: `화면(WAS)` / 이름: `고객등록`

SQL·프로시저 칸:
```xml
<insert id="insertCust">
  INSERT INTO TB_C001 (CUST_ID, CUST_NM, GRD_CD, REG_DT)
  VALUES (#{custId}, #{custNm}, #{grdCd}, SYSDATE)
</insert>
```

Java 로직 칸:
```java
public void registerCust(CustDto dto) {
    String grd = dto.getAge() >= 60 ? "S" : "N";
    dto.setGrdCd(grd);
    custMapper.insertCust(dto);
}
```

**기대 매핑**

| 대상 | 원천 | 가공 |
|---|---|---|
| TB_C001.CUST_ID | (화면입력).custId | — |
| TB_C001.CUST_NM | (화면입력).custNm | — |
| TB_C001.GRD_CD | (화면입력).age | 60 이상 'S', 아니면 'N' |
| TB_C001.REG_DT | (상수).SYSDATE | — |

## 확인 시나리오

1. **흐름도:** 예시 2 → 예시 1 순서 또는 반대 순서로 등록 → `TB_B001.CUST_GRD` 검색 → `(화면입력).age → TB_C001.GRD_CD → TB_B001.CUST_GRD` 로 이어져야 함. `TB_A001`, `TB_A002` 상자에는 `원천 미등록` 배지.
2. **영향도:** 예시 2의 수정본에서 `GRD_CD` 기준을 `>= 65`로 바꿔 확인 → 바뀐 매핑 `TB_C001.GRD_CD`(변경), 영향받는 곳 `TB_B001.CUST_GRD`(1단계) + 주황 경고.
3. **간소화:** 예시 1 → `INSERT` 후 `UPDATE`로 금액을 다시 빼는 부분을 한 번의 `INSERT ... SELECT`로 합치는 제안이 나오면 정상.
