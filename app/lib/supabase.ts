/// <reference types="node" />

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseConfig } from "@/lib/supabase/config";

const { url, anonKey } = getSupabaseConfig();

export const supabase = createBrowserClient<Database>(url, anonKey);
