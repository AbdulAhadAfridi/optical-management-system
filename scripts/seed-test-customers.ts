import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL!);

const BRANDS = ["Ray-Ban", "Oakley", "Gucci", "Prada", "Tom Ford", "Versace", "Dior", "Chanel", "Armani", "Boss",
  "Cartier", "Burberry", "Fendi", "Bvlgari", "Persol", "Maui Jim", "Costa", "Silhouette", "Nike Vision", "Carrera"];
const MODELS = ["RB5154", "OX8046", "GG0036", "PR09TV", "TF5293", "VE3186", "CD0233", "CH3281", "EA3098", "HB1036",
  "CT0252", "BE2280", "FE0038", "BV4119", "PO3007", "MJ439", "CS6S9", "SI5515", "NK7124", "CA1123",
  "RB7047", "OX5038", "GG0121", "PR16MV", "TF5178", "VE1228", "CD0172", "CH3392", "EA1041", "HB0785",
  "RB6375", "OX3227", "GG0574", "PR54UV", "TF5504", "VE3271", "CD0156", "CH3414", "EA3170", "HB1066"];
const TYPES = ["Full Rim", "Half Rim", "Rimless", "Cat Eye", "Aviator", "Rectangle", "Round", "Square"];
const COLORS = ["Black", "Gold", "Silver", "Brown", "Blue", "Tortoise", "Red", "Green", "Grey", "Rose Gold",
  "Matte Black", "Crystal", "Havana", "Navy", "Burgundy", "Gunmetal", "White", "Purple", "Orange", "Pink"];
const MATERIALS = ["Plastic", "Metal", "Titanium", "Acetate", "TR-90", "Stainless Steel", "Sheet"];
const SIZES = ["48-18-135", "50-18-140", "52-18-140", "54-16-145", "55-17-140", "56-18-145", "58-14-140", "50-20-140"];

function pad(n: number) { return String(n).padStart(4, "0"); }
function rand<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function randInt(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }

const FIRST_NAMES = ["Ahmed", "Ali", "Hassan", "Bilal", "Usman", "Tariq", "Kashif", "Imran", "Faisal", "Kamran",
  "Zubair", "Noman", "Adeel", "Waheed", "Junaid", "Naveed", "Shahid", "Sajid", "Rashid", "Hamid",
  "Asim", "Saleem", "Qadir", "Faraz", "Irfan", "Arif", "Sohail", "Tahir", "Nadeem", "Javed",
  "Zain", "Omar", "Yousuf", "Ibrahim", "Dawood", "Saad", "Rizwan", "Waqar", "Shafiq", "Akbar",
  "Ayesha", "Fatima", "Saira", "Hina", "Nadia", "Sana", "Amina", "Bushra", "Rabia", "Zara"];
const LAST_NAMES = ["Khan", "Ahmed", "Ali", "Hussain", "Malik", "Shah", "Butt", "Iqbal", "Siddiqui", "Qureshi",
  "Mirza", "Raza", "Chaudhry", "Aslam", "Baig", "Hashmi", "Rizvi", "Sheikh", "Abbasi", "Rehman"];
const CITIES = ["Faisalabad", "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Multan", "Peshawar", "Gujranwala", "Sialkot", "Quetta"];

async function main() {
  console.log("🚀 Phase 1: Creating 9,904 customers + 70 frames...\n");

  // ── Get current max customer sequence ──
  const [custSeq] = await sql`SELECT coalesce(max(cast(substring(customer_id from '[0-9]+$') as integer)), 0) as max_seq FROM customers`;
  let custNum = (custSeq?.max_seq || 0) + 1;

  // ── Create 9,904 customers one batch at a time (50 per batch) ──
  const TOTAL_CUSTOMERS = 9904;
  const BATCH_SIZE = 50;
  const batches = Math.ceil(TOTAL_CUSTOMERS / BATCH_SIZE);

  for (let b = 0; b < batches; b++) {
    const batchStart = b * BATCH_SIZE;
    const batchEnd = Math.min(batchStart + BATCH_SIZE, TOTAL_CUSTOMERS);
    const count = batchEnd - batchStart;

    const rows: string[] = [];
    for (let i = 0; i < count; i++) {
      const custId = `MO-C-${pad(custNum)}`;
      const fullName = `${rand(FIRST_NAMES)} ${rand(LAST_NAMES)}`;
      const phone = `03${randInt(10, 49)}${String(randInt(1000000, 9999999))}`;
      const city = rand(CITIES);
      const address = `${randInt(1, 500)} ${rand(["Main Blvd", "Street", "Colony", "Road", "Avenue"])}, ${city}`;
      const rating = randInt(1, 5);

      // Escape single quotes in names
      const safeName = fullName.replace(/'/g, "''");
      const safeAddr = address.replace(/'/g, "''");
      rows.push(`('${custId}', '${safeName}', '${phone}', '${safeAddr}', ${rating}, 'active')`);
      custNum++;
    }

    await sql.query(
      `INSERT INTO customers (customer_id, full_name, phone, address, star_rating, status) VALUES ${rows.join(",")}`
    );

    const progress = Math.round((batchEnd / TOTAL_CUSTOMERS) * 100);
    process.stdout.write(`\r  📋 Customers: ${batchEnd.toLocaleString()} / ${TOTAL_CUSTOMERS.toLocaleString()} (${progress}%)`);
  }
  console.log("\n  ✅ All 9,904 customers created!\n");

  // ── Create 70 frames with qty 500-800 ──
  console.log("  🖼️  Creating 70 frames...");
  for (let i = 0; i < 70; i++) {
    const brand = BRANDS[i % BRANDS.length];
    const model = MODELS[i % MODELS.length];
    const fType = rand(TYPES);
    const color = COLORS[i % COLORS.length];
    const material = rand(MATERIALS);
    const size = rand(SIZES);
    const qty = randInt(500, 800);
    const sellingPrice = randInt(1500, 25000);
    const purchasingPrice = Math.round(sellingPrice * (0.4 + Math.random() * 0.3));

    await sql`INSERT INTO frames (brand, model_no, frame_type, color, material, size, quantity, selling_price, purchasing_price, status)
      VALUES (${brand}, ${model}, ${fType}, ${color}, ${material}, ${size}, ${qty}, ${String(sellingPrice)}, ${String(purchasingPrice)}, 'available')`;
  }
  console.log("  ✅ 70 frames created (qty 500-800 each)!\n");

  console.log("🎉 Phase 1 complete! Now run Phase 2:");
  console.log("   npx tsx scripts/seed-test-orders.ts\n");
}

main().catch(console.error);
