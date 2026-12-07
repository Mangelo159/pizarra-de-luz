"use client";

import AdminGate from "./AdminGate";
import BoardList from "./BoardList";

export default function Page() {
  return <AdminGate>{(session) => <BoardList userId={session.user.id} />}</AdminGate>;
}
