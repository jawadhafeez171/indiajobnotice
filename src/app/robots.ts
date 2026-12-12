import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/*?search=*",
          "/*?q=*",
          "/*?filter=*",
          "/*?category=*",
          "/*?sort=*",
        ],
      },
    ],
    // the week's new job pages apart (12 Dec): a short list Google can re-read often
    sitemap: ["https://www.indiajobnotice.com/sitemap.xml", "https://www.indiajobnotice.com/sitemap-new.xml"],
    host: "https://www.indiajobnotice.com",
  };
}
