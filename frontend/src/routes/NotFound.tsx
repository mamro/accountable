import { Link } from "react-router-dom";

export function NotFound({
  what = "page",
  backTo = "/",
  backLabel = "Back to the dashboard",
}: {
  what?: string;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="panel mx-auto mt-16 max-w-md p-8 text-center">
      <h1 className="text-xl">We can't find that {what}.</h1>
      <p className="mt-2 text-body">It may have been deleted, or the link may be wrong.</p>
      <Link to={backTo} className="btn btn-primary mt-4 no-underline">
        {backLabel}
      </Link>
    </div>
  );
}
