export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          follower_count: number;
          following_count: number;
          review_count: number;
          is_admin: boolean;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['profiles']['Row'], 'follower_count' | 'following_count' | 'review_count' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
      };
      coffee_shops: {
        Row: {
          id: string;
          name: string;
          address: string;
          city: string;
          state: string;
          lat: number;
          lng: number;
          google_place_id: string | null;
          phone: string | null;
          website: string | null;
          hours: Json | null;
          photo_url: string | null;
          avg_rating: number | null;
          review_count: number;
          is_chain: boolean;
          status: 'approved' | 'pending' | 'rejected';
          submitted_by: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['coffee_shops']['Row'], 'avg_rating' | 'review_count' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['coffee_shops']['Insert']>;
      };
      reviews: {
        Row: {
          id: string;
          user_id: string;
          shop_id: string;
          rating: number;
          body: string | null;
          photo_url: string | null;
          like_count: number;
          comment_count?: number;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['reviews']['Row'], 'like_count' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['reviews']['Insert']>;
      };
      follows: {
        Row: {
          follower_id: string;
          following_id: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['follows']['Row'], 'created_at'>;
        Update: never;
      };
      review_likes: {
        Row: {
          user_id: string;
          review_id: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['review_likes']['Row'], 'created_at'>;
        Update: never;
      };
      review_comments: {
        Row: {
          id: string;
          review_id: string;
          user_id: string;
          body: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['review_comments']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['review_comments']['Insert']>;
      };
    };
    Views: {};
    Functions: {};
  };
}

// Convenience types
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type CoffeeShop = Database['public']['Tables']['coffee_shops']['Row'];
export type Review = Database['public']['Tables']['reviews']['Row'];

export type ReviewWithDetails = Review & {
  profiles: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>;
  coffee_shops: Pick<CoffeeShop, 'id' | 'name' | 'city' | 'state'>;
  liked_by_me?: boolean;
};

export type ReviewComment = Database['public']['Tables']['review_comments']['Row'];
export type ReviewCommentWithProfile = ReviewComment & {
  profiles: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>;
};
