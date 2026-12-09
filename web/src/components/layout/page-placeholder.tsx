import { Construction } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/** Marks a route that exists in navigation but whose task has not been built yet. */
export function PagePlaceholder({ task, description }: { task: string; description: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <Construction className="size-8 text-warning" />
        <p className="font-semibold">الصفحة دي لسه هتتبني في {task}</p>
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
