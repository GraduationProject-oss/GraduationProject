"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/requests/status-badge";
import { api } from "@/lib/api";
import type { DrugRequestSummary } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

/** First cut of the Drug Requests page against the mock contract (WEB-02). Filters and details land in WEB-06. */
export default function AdminRequestsPage() {
  const [rows, setRows] = useState<DrugRequestSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .adminRequests()
      .then((page) => setRows(page.data))
      .catch((e: Error) => setError(e.message));
  }, []);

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
              <TableHead className="text-start">رقم الطلب</TableHead>
              <TableHead className="text-start">الدواء</TableHead>
              <TableHead className="text-start">وقت الإنشاء</TableHead>
              <TableHead className="text-start">الردود</TableHead>
              <TableHead className="text-start">الحالة</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows === null && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            )}
            {rows?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  مفيش طلبات في الفترة دي.
                </TableCell>
              </TableRow>
            )}
            {rows?.map((r) => (
              <TableRow key={r.id}>
                <TableCell dir="ltr" className="text-end font-mono text-xs">
                  {r.id?.slice(0, 8)}
                </TableCell>
                <TableCell className="font-semibold">{r.drugName}</TableCell>
                <TableCell>{formatDateTime(r.createdAt)}</TableCell>
                <TableCell>{r.responseCount ?? 0}</TableCell>
                <TableCell>
                  <StatusBadge status={r.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
