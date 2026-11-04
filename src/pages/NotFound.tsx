import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <p className="text-4xl font-semibold">404</p>
      <p className="text-sm text-muted-foreground">Такой страницы нет.</p>
      <Button asChild variant="outline">
        <Link to="/memos">К служебным запискам</Link>
      </Button>
    </div>
  );
}
