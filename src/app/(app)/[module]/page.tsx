import { notFound } from "next/navigation";

export default async function ModulePlaceholder({
  params,
}: {
  params: { module: string };
}) {
  void params;
  notFound();
}
