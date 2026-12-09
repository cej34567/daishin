import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 개발 서버를 127.0.0.1로 열어도 동작하도록 (빈 브라우저 저장소로 확인할 때 사용). 배포에는 영향 없음
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
