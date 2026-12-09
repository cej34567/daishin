import { Suspense } from "react";
import LogicScreen from "@/components/logic/LogicScreen";

export default function LogicPage() {
  return (
    <Suspense>
      <LogicScreen />
    </Suspense>
  );
}
