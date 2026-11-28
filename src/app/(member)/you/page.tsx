import { EmptyScreen } from "@/components/EmptyScreen";

export const metadata = { title: "You · huco" };

export default function YouPage() {
  return (
    <EmptyScreen title="Fresh passport." line="Stamps come from showing up.">
      <form action="/auth/sign-out" method="post" className="mt-8">
        <button type="submit" className="pill-button border-2 border-moon-muted text-moon">
          Sign out
        </button>
      </form>
    </EmptyScreen>
  );
}
