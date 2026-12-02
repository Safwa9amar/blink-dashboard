"use client";

import { useTranslations } from "next-intl";
import { Badge, PageHeader, type Column } from "@/components/ui";
import { EditUserButton, DeleteUserButton, AddUserButton, PeopleList, personName, type PeopleFilters, type PersonRow } from "@/features/users";
import type { PagedResult } from "@/features/marketplace";
import { exportUsers, searchUsers } from "./action";

const roleVariant: Record<string, "primary" | "success" | "info" | "warning" | "default"> = {
  rider: "success",
  merchant: "info",
  agent: "warning",
  customer: "default",
};

export default function UsersClient({
  initial,
  initialFilters,
}: {
  initial: PagedResult<PersonRow>;
  initialFilters: PeopleFilters;
}) {
  const t = useTranslations("users");
  const tc = useTranslations("common");

  const columns: Column<PersonRow>[] = [
    {
      key: "name",
      label: t("name"),
      render: (p) => <span className="font-medium text-text">{personName(p)}</span>,
    },
    { key: "phoneNumber", label: t("phone"), render: (p) => <span dir="ltr">{p.phoneNumber || "—"}</span> },
    {
      key: "role",
      label: t("role"),
      render: (p) => (
        <span className="inline-flex flex-wrap gap-1">
          <Badge variant={roleVariant[p.role] ?? "default"}>{p.role}</Badge>
          {p.staffRole && <Badge variant="primary">{p.staffRole}</Badge>}
        </span>
      ),
    },
    {
      key: "createdAt",
      label: tc("created"),
      render: (p) => <span className="text-subtext">{new Date(p.createdAt).toLocaleDateString()}</span>,
    },
    {
      key: "actions",
      label: t("actions"),
      render: (p) => (
        <div className="flex items-center gap-1">
          <EditUserButton
            user={{
              id: p.id,
              first_name: p.firstName,
              last_name: p.lastName,
              email: p.email,
              phone_number: p.phoneNumber ?? "",
              role: p.role,
              gender: p.gender,
            }}
          />
          <DeleteUserButton userId={p.id} />
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t("title")} description={t("description")} action={<AddUserButton />} />
      <PeopleList
        initial={initial}
        initialFilters={initialFilters}
        search={searchUsers}
        exportCsv={exportUsers}
        columns={columns}
        emptyMessage={t("empty")}
      />
    </div>
  );
}
