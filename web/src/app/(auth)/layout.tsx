import { Pill } from "lucide-react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-2 text-primary">
          <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Pill className="size-5" />
          </span>
          <span className="text-2xl font-bold">Pharma Finder</span>
        </div>
        {children}
      </div>
    </main>
  );
}
