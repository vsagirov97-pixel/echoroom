import { notFound } from "next/navigation";

/** Unknown admin address → the admin's own "not found" page. */
export default function UnknownAdminPage() {
  notFound();
}
