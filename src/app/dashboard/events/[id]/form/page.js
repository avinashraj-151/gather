import { notFound } from "next/navigation";
import { FormBuilder } from "@/components/form-builder/form-builder";
import { requireOrg } from "@/lib/auth";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();
  const { data } = await supabase.from("events").select("name").eq("id", id).maybeSingle();
  return { title: `Registration form · ${data?.name ?? "Event"} · Gather` };
}

export default async function EventFormBuilderRoute({ params }) {
  const { id } = await params;
  const { supabase } = await requireOrg();

  const [{ data: event }, { data: fields }] = await Promise.all([
    supabase
      .from("events")
      .select("id, name, slug, page_config")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("form_fields")
      .select("*") // includes `rules` once migration 002 has been run
      .eq("event_id", id)
      .order("position", { ascending: true }),
  ]);

  if (!event) notFound();

  return <FormBuilder event={event} initialFields={fields ?? []} />;
}
