import { ShieldX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "غير مسموح" };

export default function AccessDeniedPage() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
        <ShieldX className="size-10 text-destructive" />
        <h1 className="text-lg font-bold">الصفحة دي مش متاحة لحسابك</h1>
        <p className="text-sm text-muted-foreground">سجّل الدخول بحساب له الصلاحية المطلوبة.</p>
        <Button asChild variant="outline">
          <Link href="/sign-in">الرجوع لتسجيل الدخول</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
