"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/requests/status-badge";
import { api, ApiClientError } from "@/lib/api";
import type { InboxItem } from "@/lib/api/types";
import { formatDateTime, formatDistance } from "@/lib/format";

/** First cut of the pharmacy inbox against the mock contract (WEB-02). Responding lands in WEB-05 / WEB-07. */
export default function PharmacyInboxPage() {
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingIntegration, setPendingIntegration] = useState(false);

  useEffect(() => {
    api
      .pharmacyInbox()
      .then((page) => setItems(page.data))
      .catch((err: unknown) => {
        if (err instanceof ApiClientError && err.status === 404) setPendingIntegration(true);
        else setError("تعذّر تحميل الطلبات الواردة. حاول تاني.");
      });
  }, []);

  if (pendingIntegration) return (
    <div className="pf-panel">
      <p>الطلبات الواردة هتظهر هنا بعد تشغيل خدمة توزيع الطلبات.</p>
    </div>
  );

  if (error)
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );

  return (
    <Card>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-start">الدواء</TableHead>
              <TableHead className="text-start">المنطقة</TableHead>
              <TableHead className="text-start">المسافة</TableHead>
              <TableHead className="text-start">وقت الطلب</TableHead>
              <TableHead className="text-start">الحالة</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items === null &&
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {items?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  مفيش طلبات جديدة دلوقتي.
                </TableCell>
              </TableRow>
            )}
            {items?.map((item) => (
              <TableRow key={item.requestId}>
                <TableCell className="font-semibold">{item.drugName}</TableCell>
                <TableCell>{item.patientArea ?? "—"}</TableCell>
                <TableCell>{formatDistance(item.distanceMeters)}</TableCell>
                <TableCell>{formatDateTime(item.createdAt)}</TableCell>
                <TableCell>
                  <StatusBadge status={item.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
