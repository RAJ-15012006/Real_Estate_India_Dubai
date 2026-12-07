export type CountryCode = "IN" | "AE";
export type UserRole = "seeker" | "owner" | "builder" | "admin";

export interface User {
  id: string;
  email: string;
  phone?: string;
  role: UserRole;
  full_name: string;
  country_code: CountryCode;
  email_verified: boolean;
  phone_verified: boolean;
  identity_verified: boolean;
  is_suspended: boolean;
}

export interface PropertyVerification {
  status: string;
  email_verified: boolean;
  phone_verified: boolean;
  identity_verified: boolean;
  ownership_docs_submitted: boolean;
  ownership_auth_reviewed: boolean;
  builder_credentials_reviewed: boolean;
  moderation_reviewed: boolean;
  visit_confirmed: boolean;
  disclaimer: string;
}

export interface PropertyImageItem {
  id: string;
  url: string;
  media_type: string;
  caption: string;
  sort_order: number;
}

export interface Property {
  id: string;
  owner_id: string;
  owner_name: string;
  owner_role: string;
  organization_id?: string | null;
  organization_name?: string | null;
  country: CountryCode;
  city: string;
  locality: string;
  address: string;
  address_masked: string;
  latitude: number;
  longitude: number;
  title: string;
  description: string;
  category: string;
  property_group: "residential" | "commercial";
  listing_type: "rent" | "sale";
  price: number;
  price_period: "month" | "year" | "total";
  currency: string;
  currency_symbol: string;
  price_per_sqft: number;
  bedrooms: number;
  bathrooms: number;
  built_up_area_sqft: number;
  carpet_area_sqft?: number | null;
  furnishing_status: string;
  parking_spaces: number;
  availability_status: string;
  available_from: string;
  maintenance_charges: number;
  security_deposit: number;
  nearby_transit: string;
  transit_distance_m?: number | null;
  country_specific_data: Record<string, unknown>;
  project_name?: string | null;
  total_units?: number | null;
  available_units?: number | null;
  verification_status: string;
  verification: PropertyVerification;
  is_featured: boolean;
  suspicious_price_flag: boolean;
  views_count: number;
  images: PropertyImageItem[];
  amenities: string[];
  owner_contact_available: boolean;
  is_saved: boolean;
  created_at?: string;
  updated_at?: string;
  ai_match_score?: number;
  ai_match_reasons?: string[];
  distance_km?: number;
}

export interface CityConfig {
  id: string;
  country_code: CountryCode;
  name: string;
  slug: string;
  latitude: number;
  longitude: number;
  popular_localities: string[];
}

export interface CountryConfig {
  code: CountryCode;
  name: string;
  currency_code: string;
  currency_symbol: string;
  phone_prefix: string;
  area_unit: string;
}

export interface AgentPayload {
  type: string;
  extracted_filters?: Record<string, unknown>;
  property_cards?: Property[];
  comparison?: {
    summary: string;
    tradeoffs: string[];
    rows: Array<Record<string, unknown>>;
  } | null;
  offer_prompt?: {
    offer_id?: string;
    property_id: string;
    property_title: string;
    asking_price: number;
    offered_price: number;
    currency: string;
    currency_symbol?: string;
    status?: string;
    requires_consent: boolean;
  } | null;
  outreach_prompt?: {
    conversation_id?: string;
    property_id: string;
    property_title?: string;
    draft_message?: string;
    message?: string;
    requires_consent: boolean;
  } | null;
  alert_created?: { id: string; label: string; channels: string[] } | null;
  suggested_followups?: string[];
}

export interface AgentMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  payload?: AgentPayload;
}

export interface NegotiationOffer {
  id: string;
  property_id: string;
  property_title: string;
  property_locality: string;
  listing_type: string;
  price_period: string;
  seeker_id: string;
  seeker_name: string;
  owner_id: string;
  owner_name: string;
  asking_price: number;
  offered_price: number;
  counter_price?: number | null;
  currency: string;
  currency_symbol: string;
  status: string;
  last_action_by: string;
  ai_summary: string;
  history: Array<{ actor: string; action: string; amount: number; note: string; timestamp: string }>;
  expires_at?: string;
  created_at?: string;
}
