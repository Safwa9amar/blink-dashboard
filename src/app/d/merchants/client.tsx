"use client";

import { useTranslations } from "next-intl";
import { PageHeader, StatGrid, StatCard, type Column } from "@/components/ui";
import {
  EditMerchantButton,
  DeleteMerchantButton,
  MerchantDetailButton,
  type Merchant,
} from "@/features/merchants";
import { PeopleList, personName, type PeopleFilters, type PersonRow } from "@/features/users";
import type { PagedResult } from "@/features/marketplace";
import { exportMerchants, searchMerchants } from "./action";

// The action buttons take the snake_case view model they always used.
const toMerchant = (p: PersonRow): Merchant => ({
  id: p.id,
  merchant_id: p.displayId,
  first_name: p.firstName,
  last_name: p.lastName,
  email: p.email,
  phone_number: p.phoneNumber,
  gender: p.gender,
  wilaya: p.wilaya,
  created_at: p.createdAt,
});

export default function MerchantsClient({
  initial,
  initialFilters,
  total,
  newCount,
  male,
  female,
}: {
  initial: PagedResult<PersonRow>;
  initialFilters: PeopleFilters;
  total: number;
  newCount: number;
  male: number;
  female: number;
}) {
  const t = useTranslations("merchants");

  const columns: Column<PersonRow>[] = [
    {
      key: "displayId",
      label: t("merchant_id"),
      render: (p) =>
        p.displayId ? (
          <span className="font-mono text-primary font-medium">{p.displayId}</span>
        ) : (
          <span className="text-subtext">—</span>
        ),
    },
    {
      key: "name",
      label: t("name"),
      render: (p) => <span className="font-medium text-text">{personName(p)}</span>,
    },
    { key: "phoneNumber", label: t("phone"), render: (p) => <span dir="ltr">{p.phoneNumber || "—"}</span> },
    {
      key: "email",
      label: t("email"),
      render: (p) => <span className="text-subtext">{p.email || "—"}</span>,
    },
    { key: "wilaya", label: t("wilaya"), render: (p) => p.wilaya || "—" },
    {
      key: "gender",
      label: t("gender"),
      render: (p) => <span className="capitalize">{p.gender || "—"}</span>,
    },
    {
      key: "createdAt",
      label: t("joined"),
      render: (p) => <span className="text-subtext">{new Date(p.createdAt).toLocaleDateString()}</span>,
    },
    {
      key: "actions",
      label: t("actions"),
      render: (p) => {
        const row = toMerchant(p);
        return (
          <div className="flex items-center gap-1">
            <MerchantDetailButton merchant={row} />
            <EditMerchantButton merchant={row} />
            <DeleteMerchantButton merchantId={p.id} />
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} />

      <StatGrid cols={4}>
        <StatCard label={t("total")} value={total} icon="store" variant="primary" />
        <StatCard label={t("new_30d")} value={newCount} icon="trending" variant="info" />
        <StatCard label={t("male")} value={male} icon="activity" variant="success" />
        <StatCard label={t("female")} value={female} icon="activity" variant="warning" />
      </StatGrid>

      <PeopleList
        initial={initial}
        initialFilters={initialFilters}
        search={searchMerchants}
        exportCsv={exportMerchants}
        columns={columns}
        emptyMessage={t("empty")}
      />
    </div>
  );
}
