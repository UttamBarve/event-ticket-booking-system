import { Outlet } from "react-router-dom";

export function RequireAuth(_props: { adminOnly?: boolean }) {
  return <Outlet />;
}
