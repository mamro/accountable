import { SearchBox } from "./SearchBox";
import { UserMenu } from "./UserMenu";

/** On the page background with no border: search on the left, the user menu on the right. */
export function TopBar() {
  return (
    <header className="mb-5 flex items-center justify-between gap-4">
      <SearchBox />
      <UserMenu />
    </header>
  );
}
