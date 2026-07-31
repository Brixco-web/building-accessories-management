import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      fullName: string;
      email: string;
      role: "OWNER" | "STAFF";
      name?: string | null;
      image?: string | null;
    };
  }

  interface User {
    id: string;
    username: string;
    fullName: string;
    role: "OWNER" | "STAFF";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
    fullName: string;
    role: "OWNER" | "STAFF";
  }
}
