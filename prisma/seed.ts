import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
}

// Seed scripts run under plain `tsx`, outside Next.js's `server-only` runtime.
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

// WhatsApp formatting: *bold*, _italic_. Line breaks are preserved as-is.
const WELFARE_CARD_MESSAGE = `🙏 *नमस्कार! आपले स्वागत आहे* 🙏
_Thank you for calling us!_

🏥 *Welfare Medicine Shoppe*
📍 मलकापूर, कराड | Malkapur, Karad

💊 *आमच्या सेवा | Our Services*
• सर्व प्रकारची औषधे | All types of medicines
• डॉक्टरांच्या प्रिस्क्रिप्शननुसार औषधे | Prescription medicines
• जनरल व सर्जिकल साहित्य | General & surgical items
• बेबी केअर व पर्सनल केअर | Baby & personal care
• BP व शुगर तपासणी उपकरणे | BP & sugar monitors
• घरपोच औषध सेवा | Home delivery

🕘 *दुकानाची वेळ | Shop Timings*
सोमवार ते रविवार | Monday – Sunday
सकाळी 9:00 ते रात्री 10:00 | 9:00 AM – 10:00 PM

📞 *संपर्क | Contact*
8698480020

💬 औषध ऑर्डर करण्यासाठी प्रिस्क्रिप्शनचा फोटो याच नंबरवर WhatsApp करा.
_Send a photo of your prescription on WhatsApp to order._

🌿 *आपले आरोग्य, आमची जबाबदारी!*
_Your health, our responsibility._`;

async function main() {
  // Idempotent: re-running the seed never overwrites edits made after seeding.
  const business = await prisma.business.upsert({
    where: { slug: "welfare-medicine-shoppe" },
    update: {},
    create: {
      slug: "welfare-medicine-shoppe",
      name: "Welfare Medicine Shoppe",
      phone: "8698480020",
      cardMessage: WELFARE_CARD_MESSAGE,
    },
  });

  console.log(`Seeded business: ${business.name} (${business.slug})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
