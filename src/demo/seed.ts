// Starter data for the public playable demo: a small corner shop with 250
// products across 21 shelves. Timestamps are stored as "minutes ago" and turned
// into real times on the visitor's first load, so every new visitor starts with
// a fresh-looking shop. Everything a visitor changes is saved in their browser.

export interface DemoSeedItem {
  section: string;
  shelf: string;
  sku: string;
  name: string;
  unit: string;
  reorderLevel: number | null;
  targetLevel: number | null;
  quantity: number | null;
  countedAgoMinutes: number | null;
  notes: string;
}

export interface DemoSeedCount {
  sku: string;
  quantity: number;
  note: string;
  countedAgoMinutes: number;
}

export interface DemoSeedWalk {
  section: string;
  note: string;
  status: 'requested' | 'in_progress' | 'done';
  createdAgoMinutes: number;
  startedAgoMinutes: number | null;
  completedAgoMinutes: number | null;
  counts: DemoSeedCount[];
}

export interface DemoSeedLog {
  area: string;
  machine: string;
  logType: 'failure' | 'resolution';
  issueType: string;
  description: string;
  agoMinutes: number;
}

export interface DemoSeedUser {
  email: string;
  name: string;
  role: 'manager' | 'employee';
}

export interface DemoSeedAudit {
  action: string;
  target_email: string;
  performed_by: string;
  agoMinutes: number;
}

export interface DemoSeed {
  items: DemoSeedItem[];
  walks: DemoSeedWalk[];
  logs: DemoSeedLog[];
  users: DemoSeedUser[];
  audit: DemoSeedAudit[];
}

export const DEMO_SEED: DemoSeed = {
  "items": [
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-01",
      "name": "Batteries AA 4-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 4,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-02",
      "name": "Chewing Gum Peppermint",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 5,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-03",
      "name": "Chocolate Bar Milk",
      "unit": "bar",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 3,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-04",
      "name": "Phone Charger USB-C",
      "unit": "each",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 7,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-05",
      "name": "Stamps Book",
      "unit": "book",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 4,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-06",
      "name": "Snack Bar Peanut",
      "unit": "bar",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 9,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-07",
      "name": "Lighters 2-pack",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 33,
      "countedAgoMinutes": 816,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-08",
      "name": "Phone Top-Up Voucher \u00a310",
      "unit": "each",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 14,
      "countedAgoMinutes": 1087,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Counter",
      "sku": "FS-01-09",
      "name": "Earphones Wired",
      "unit": "each",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 5,
      "countedAgoMinutes": 500,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Promo display",
      "sku": "FS-02-01",
      "name": "Crisps Multipack 6",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 3,
      "countedAgoMinutes": 955,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Promo display",
      "sku": "FS-02-02",
      "name": "Sparkling Water 1.5L",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 5,
      "countedAgoMinutes": 1215,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Promo display",
      "sku": "FS-02-03",
      "name": "Chocolate Bar Dark",
      "unit": "bar",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 14,
      "countedAgoMinutes": 607,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Promo display",
      "sku": "FS-02-04",
      "name": "Chewing Gum Spearmint",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 9,
      "countedAgoMinutes": 941,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Promo display",
      "sku": "FS-02-05",
      "name": "Bottled Iced Tea 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 21,
      "countedAgoMinutes": 1133,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Promo display",
      "sku": "FS-02-06",
      "name": "Scented Candle",
      "unit": "each",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 9,
      "countedAgoMinutes": 475,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-01",
      "name": "Cola 330ml Can",
      "unit": "can",
      "reorderLevel": 24,
      "targetLevel": 72,
      "quantity": 30,
      "countedAgoMinutes": 1055,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-02",
      "name": "Cola Zero 330ml Can",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 0,
      "countedAgoMinutes": 148,
      "notes": "Out at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-03",
      "name": "Lemonade 330ml Can",
      "unit": "can",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 14,
      "countedAgoMinutes": 600,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-04",
      "name": "Still Water 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 4,
      "countedAgoMinutes": 39,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-05",
      "name": "Sparkling Water 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 13,
      "countedAgoMinutes": 112,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-06",
      "name": "Energy Drink 250ml",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 5,
      "countedAgoMinutes": 818,
      "notes": "Low at the last count"
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-07",
      "name": "Iced Tea Peach 500ml",
      "unit": "bottle",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 11,
      "countedAgoMinutes": 411,
      "notes": ""
    },
    {
      "section": "Front of Store",
      "shelf": "Window fridge",
      "sku": "FS-03-08",
      "name": "Orange Fizz 1L",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 21,
      "countedAgoMinutes": 642,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-01",
      "name": "Whole Milk 1L",
      "unit": "carton",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 14,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-02",
      "name": "Semi-Skimmed Milk 1L",
      "unit": "carton",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 11,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-03",
      "name": "Semi-Skimmed Milk 2L",
      "unit": "carton",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 2,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-04",
      "name": "Skimmed Milk 1L",
      "unit": "carton",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 9,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-05",
      "name": "Whole Milk 2L",
      "unit": "carton",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 10,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-06",
      "name": "Oat Milk 1L",
      "unit": "carton",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 8,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-07",
      "name": "Lactose-Free Milk 1L",
      "unit": "carton",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 7,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-08",
      "name": "Greek Yoghurt 500g",
      "unit": "tub",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 11,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-09",
      "name": "Natural Yoghurt 500g",
      "unit": "tub",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 4,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-10",
      "name": "Fruit Yoghurt Strawberry 150g",
      "unit": "pot",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 16,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-11",
      "name": "Fruit Yoghurt Peach 150g",
      "unit": "pot",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 14,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-12",
      "name": "Butter Salted 250g",
      "unit": "block",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 18,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-13",
      "name": "Butter Unsalted 250g",
      "unit": "block",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 7,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-14",
      "name": "Cheese Gouda Slices 150g",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 5,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-15",
      "name": "Grated Cheese 200g",
      "unit": "bag",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 9,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-16",
      "name": "Cream Cheese 175g",
      "unit": "tub",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 6,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-17",
      "name": "Single Cream 200ml",
      "unit": "carton",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 8,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-18",
      "name": "Double Cream 200ml",
      "unit": "carton",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 7,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-19",
      "name": "Free Range Eggs 10",
      "unit": "box",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 16,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-20",
      "name": "Free Range Eggs 6",
      "unit": "box",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 13,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf A",
      "sku": "DD-01-21",
      "name": "Paneer 225g",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 4,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-01",
      "name": "Salami Slices 100g",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 4,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-02",
      "name": "Cooked Ham 120g",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 7,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-03",
      "name": "Bacon Rashers 200g",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 3,
      "countedAgoMinutes": null,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-04",
      "name": "Fresh Pasta 250g",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 9,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-05",
      "name": "Houmous 200g",
      "unit": "tub",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 10,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-06",
      "name": "Coleslaw 300g",
      "unit": "tub",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 0,
      "countedAgoMinutes": null,
      "notes": "Out at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-07",
      "name": "Fresh Soup Tomato 600g",
      "unit": "carton",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 8,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-08",
      "name": "Chilled Pizza Margherita",
      "unit": "each",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 5,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-09",
      "name": "Chilled Pizza Pepperoni",
      "unit": "each",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 0,
      "countedAgoMinutes": null,
      "notes": "Out at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-10",
      "name": "Sausage Rolls 4-pack",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 790,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-11",
      "name": "Scotch Egg",
      "unit": "each",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 11,
      "countedAgoMinutes": 440,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-12",
      "name": "Chicken Breast Fillets 300g",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 9,
      "countedAgoMinutes": 3991,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-13",
      "name": "Mature Cheddar Block 350g",
      "unit": "block",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 8,
      "countedAgoMinutes": 1237,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-14",
      "name": "Mozzarella Ball 125g",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 31,
      "countedAgoMinutes": 304,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-15",
      "name": "Feta 200g",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 13,
      "countedAgoMinutes": 1254,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-16",
      "name": "Pesto 190g",
      "unit": "jar",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 11,
      "countedAgoMinutes": 157,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-17",
      "name": "Tortilla Wraps 8",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 8,
      "countedAgoMinutes": 502,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 1, shelf B",
      "sku": "DD-02-18",
      "name": "Fresh Dough Balls",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 10,
      "countedAgoMinutes": 933,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-01",
      "name": "Still Water 1.5L",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 15,
      "countedAgoMinutes": 1181,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-02",
      "name": "Sparkling Water 1.5L",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 5,
      "countedAgoMinutes": 795,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-03",
      "name": "Cola 1.25L",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 472,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-04",
      "name": "Cola Zero 1.25L",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 8,
      "countedAgoMinutes": 3543,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-05",
      "name": "Lemonade 1L",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 19,
      "countedAgoMinutes": 1293,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-06",
      "name": "Orange Fizz 1L",
      "unit": "bottle",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 17,
      "countedAgoMinutes": 800,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-07",
      "name": "Iced Tea Peach 500ml",
      "unit": "bottle",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 11,
      "countedAgoMinutes": 217,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-08",
      "name": "Energy Drink 250ml",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 5,
      "countedAgoMinutes": 1054,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-09",
      "name": "Isotonic Sport Drink 500ml",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 10,
      "countedAgoMinutes": 4708,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-10",
      "name": "Apple Juice 1L",
      "unit": "carton",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 1,
      "countedAgoMinutes": 1226,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-11",
      "name": "Orange Juice 1L",
      "unit": "carton",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 12,
      "countedAgoMinutes": 1010,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf A",
      "sku": "DD-03-12",
      "name": "Tomato Juice 500ml",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 15,
      "countedAgoMinutes": 145,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-01",
      "name": "Cola 330ml Can",
      "unit": "can",
      "reorderLevel": 24,
      "targetLevel": 72,
      "quantity": 30,
      "countedAgoMinutes": 263,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-02",
      "name": "Cola Zero 330ml Can",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 0,
      "countedAgoMinutes": 1150,
      "notes": "Out at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-03",
      "name": "Lemonade 330ml Can",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 32,
      "countedAgoMinutes": 578,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-04",
      "name": "Still Water 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 4,
      "countedAgoMinutes": 422,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-05",
      "name": "Sparkling Water 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 13,
      "countedAgoMinutes": 847,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-06",
      "name": "Iced Tea Lemon 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 5,
      "countedAgoMinutes": 128,
      "notes": "Low at the last count"
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-07",
      "name": "Energy Drink Sugar-Free 250ml",
      "unit": "can",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 7,
      "countedAgoMinutes": 1092,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-08",
      "name": "Tonic Water 200ml",
      "unit": "bottle",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 15,
      "countedAgoMinutes": 288,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-09",
      "name": "Ginger Ale 330ml",
      "unit": "can",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 19,
      "countedAgoMinutes": 1073,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 2, shelf B",
      "sku": "DD-04-10",
      "name": "Root Beer 330ml",
      "unit": "can",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 15,
      "countedAgoMinutes": 41,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 3, shelf A",
      "sku": "DD-05-01",
      "name": "Still Water 6x1.5L Case",
      "unit": "case",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 20,
      "countedAgoMinutes": 1774,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 3, shelf A",
      "sku": "DD-05-02",
      "name": "Cola 6x1.25L Case",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 6,
      "countedAgoMinutes": 642,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 3, shelf A",
      "sku": "DD-05-03",
      "name": "Sparkling Water 6x500ml Case",
      "unit": "case",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 9,
      "countedAgoMinutes": 2116,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 3, shelf A",
      "sku": "DD-05-04",
      "name": "Orange Juice 6x1L Case",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 20,
      "countedAgoMinutes": 2561,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 3, shelf A",
      "sku": "DD-05-05",
      "name": "Oat Milk 6x1L Case",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 12,
      "countedAgoMinutes": 974,
      "notes": ""
    },
    {
      "section": "Drinks & Dairy",
      "shelf": "Chiller 3, shelf A",
      "sku": "DD-05-06",
      "name": "Whole Milk 6x1L Case",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 3,
      "countedAgoMinutes": 4917,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-01",
      "name": "Pasta Penne 500g",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 12,
      "countedAgoMinutes": 1284,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-02",
      "name": "Pasta Fusilli 500g",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 25,
      "countedAgoMinutes": 30,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-03",
      "name": "Spaghetti 500g",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 13,
      "countedAgoMinutes": 1314,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-04",
      "name": "Basmati Rice 1kg",
      "unit": "bag",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 9,
      "countedAgoMinutes": 4204,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-05",
      "name": "Long Grain Rice 1kg",
      "unit": "bag",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 23,
      "countedAgoMinutes": 1113,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-06",
      "name": "Risotto Rice 500g",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 5,
      "countedAgoMinutes": 184,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-07",
      "name": "Couscous 500g",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 9,
      "countedAgoMinutes": 236,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-08",
      "name": "Egg Noodles 250g",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 3,
      "countedAgoMinutes": 1263,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-09",
      "name": "Flour 1kg",
      "unit": "bag",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 28,
      "countedAgoMinutes": 28,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-10",
      "name": "Porridge Oats 1kg",
      "unit": "bag",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 11,
      "countedAgoMinutes": 1257,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-11",
      "name": "Corn Flakes 500g",
      "unit": "box",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 4,
      "countedAgoMinutes": 352,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-12",
      "name": "Muesli 750g",
      "unit": "box",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 17,
      "countedAgoMinutes": 5582,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf A",
      "sku": "DG-01-13",
      "name": "Weetabix 24-pack",
      "unit": "box",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 11,
      "countedAgoMinutes": 518,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-01",
      "name": "Baked Beans 400g",
      "unit": "tin",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 4,
      "countedAgoMinutes": 887,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-02",
      "name": "Chopped Tomatoes 400g",
      "unit": "tin",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 5,
      "countedAgoMinutes": 3140,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-03",
      "name": "Tuna Chunks 145g",
      "unit": "tin",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 6,
      "countedAgoMinutes": 4649,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-04",
      "name": "Sweetcorn 340g",
      "unit": "tin",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 15,
      "countedAgoMinutes": 3219,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-05",
      "name": "Chickpeas 400g",
      "unit": "tin",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 88,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-06",
      "name": "Red Kidney Beans 400g",
      "unit": "tin",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 15,
      "countedAgoMinutes": 3767,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-07",
      "name": "Sliced Carrots 300g",
      "unit": "tin",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 7,
      "countedAgoMinutes": 568,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-08",
      "name": "Peas 300g",
      "unit": "tin",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 12,
      "countedAgoMinutes": 1069,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-09",
      "name": "Tomato Soup 400g",
      "unit": "tin",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 19,
      "countedAgoMinutes": 5206,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-10",
      "name": "Mushroom Soup 400g",
      "unit": "tin",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 8,
      "countedAgoMinutes": 3778,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-11",
      "name": "Coconut Milk 400ml",
      "unit": "tin",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 12,
      "countedAgoMinutes": 580,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-12",
      "name": "Pasta Sauce 500g",
      "unit": "jar",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 22,
      "countedAgoMinutes": 1160,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf B",
      "sku": "DG-02-13",
      "name": "Curry Sauce Jar 440g",
      "unit": "jar",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 7,
      "countedAgoMinutes": 393,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-01",
      "name": "Olive Oil 500ml",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 3,
      "countedAgoMinutes": 550,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-02",
      "name": "Sunflower Oil 1L",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 2444,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-03",
      "name": "Salt 500g",
      "unit": "bag",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 12,
      "countedAgoMinutes": 1346,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-04",
      "name": "Black Pepper 50g",
      "unit": "jar",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 24,
      "countedAgoMinutes": 3122,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-05",
      "name": "Paprika 50g",
      "unit": "jar",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 13,
      "countedAgoMinutes": 27,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-06",
      "name": "Vinegar 500ml",
      "unit": "bottle",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 10,
      "countedAgoMinutes": 562,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-07",
      "name": "Ketchup 460g",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 2,
      "countedAgoMinutes": 5599,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-08",
      "name": "Brown Sauce 450g",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 5,
      "countedAgoMinutes": 331,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-09",
      "name": "Mustard 200g",
      "unit": "jar",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 16,
      "countedAgoMinutes": 799,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-10",
      "name": "Mayonnaise 400g",
      "unit": "jar",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 13,
      "countedAgoMinutes": 1286,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-11",
      "name": "Honey 340g",
      "unit": "jar",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 11,
      "countedAgoMinutes": 1341,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-12",
      "name": "Strawberry Jam 340g",
      "unit": "jar",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 21,
      "countedAgoMinutes": 1338,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-13",
      "name": "Peanut Butter 340g",
      "unit": "jar",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 7,
      "countedAgoMinutes": 2511,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-14",
      "name": "Marmite 250g",
      "unit": "jar",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 9,
      "countedAgoMinutes": 2219,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-15",
      "name": "Gravy Granules 200g",
      "unit": "box",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 15,
      "countedAgoMinutes": 4124,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf C",
      "sku": "DG-03-16",
      "name": "Stock Cubes 12-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 18,
      "countedAgoMinutes": 4354,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-01",
      "name": "Crisps Salted 150g",
      "unit": "bag",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 5,
      "countedAgoMinutes": 81,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-02",
      "name": "Crisps Cheese & Onion 150g",
      "unit": "bag",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 19,
      "countedAgoMinutes": 568,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-03",
      "name": "Tortilla Chips 180g",
      "unit": "bag",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 9,
      "countedAgoMinutes": 136,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-04",
      "name": "Pretzels 175g",
      "unit": "bag",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 10,
      "countedAgoMinutes": 691,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-05",
      "name": "Salted Peanuts 200g",
      "unit": "bag",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 17,
      "countedAgoMinutes": 1062,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-06",
      "name": "Roasted Cashews 150g",
      "unit": "bag",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 29,
      "countedAgoMinutes": 5105,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-07",
      "name": "Digestive Biscuits 400g",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 11,
      "countedAgoMinutes": 5099,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-08",
      "name": "Custard Creams 400g",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 28,
      "countedAgoMinutes": 1155,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-09",
      "name": "Chocolate Digestives 300g",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 18,
      "countedAgoMinutes": 1151,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-10",
      "name": "Breakfast Bars 6-pack",
      "unit": "box",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 11,
      "countedAgoMinutes": 1253,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-11",
      "name": "Popcorn Microwave 3-pack",
      "unit": "box",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 3,
      "countedAgoMinutes": 294,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, shelf D",
      "sku": "DG-04-12",
      "name": "Rice Cakes 130g",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 27,
      "countedAgoMinutes": 1024,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-01",
      "name": "Sugar 1kg",
      "unit": "bag",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 12,
      "countedAgoMinutes": 1035,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-02",
      "name": "Icing Sugar 500g",
      "unit": "bag",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 11,
      "countedAgoMinutes": 95,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-03",
      "name": "Brown Sugar 500g",
      "unit": "bag",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 23,
      "countedAgoMinutes": 1157,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-04",
      "name": "Baking Powder 200g",
      "unit": "jar",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 12,
      "countedAgoMinutes": 346,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-05",
      "name": "Vanilla Essence 38ml",
      "unit": "bottle",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 12,
      "countedAgoMinutes": 832,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-06",
      "name": "Cocoa Powder 250g",
      "unit": "tub",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 10,
      "countedAgoMinutes": 265,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-07",
      "name": "Dried Yeast 56g",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 13,
      "countedAgoMinutes": 5403,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-08",
      "name": "Raisins 500g",
      "unit": "bag",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 21,
      "countedAgoMinutes": 864,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-09",
      "name": "Sultanas 500g",
      "unit": "bag",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 11,
      "countedAgoMinutes": 2560,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-10",
      "name": "Ground Coffee 200g",
      "unit": "bag",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 13,
      "countedAgoMinutes": 323,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-11",
      "name": "Instant Coffee 200g",
      "unit": "jar",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 4,
      "countedAgoMinutes": 586,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-12",
      "name": "Breakfast Tea 80 bags",
      "unit": "box",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 5,
      "countedAgoMinutes": 732,
      "notes": "Low at the last count"
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-13",
      "name": "Green Tea 40 bags",
      "unit": "box",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 15,
      "countedAgoMinutes": 1028,
      "notes": ""
    },
    {
      "section": "Dry Goods",
      "shelf": "Aisle 2, top shelf",
      "sku": "DG-05-14",
      "name": "Hot Chocolate 400g",
      "unit": "tub",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 31,
      "countedAgoMinutes": 1050,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-01",
      "name": "Washing Powder 2kg",
      "unit": "box",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 3,
      "countedAgoMinutes": 409,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-02",
      "name": "Washing Liquid 1.5L",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 29,
      "countedAgoMinutes": 1690,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-03",
      "name": "Fabric Softener 1L",
      "unit": "bottle",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 22,
      "countedAgoMinutes": 2808,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-04",
      "name": "Washing Up Liquid 500ml",
      "unit": "bottle",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 5,
      "countedAgoMinutes": 1297,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-05",
      "name": "Dishwasher Tabs 30-pack",
      "unit": "box",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 1,
      "countedAgoMinutes": 452,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-06",
      "name": "Surface Cleaner 750ml",
      "unit": "bottle",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 17,
      "countedAgoMinutes": 2617,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-07",
      "name": "Glass Cleaner 500ml",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 11,
      "countedAgoMinutes": 4087,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-08",
      "name": "Bleach 1L",
      "unit": "bottle",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 21,
      "countedAgoMinutes": 3094,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-09",
      "name": "Toilet Cleaner 750ml",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 9,
      "countedAgoMinutes": 2597,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-10",
      "name": "Floor Cleaner 1L",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 3625,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf A",
      "sku": "HT-01-11",
      "name": "Descaler 250ml",
      "unit": "bottle",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 12,
      "countedAgoMinutes": 868,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-01",
      "name": "Kitchen Roll 2-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 3,
      "countedAgoMinutes": 263,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-02",
      "name": "Toilet Roll 4-pack",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 4,
      "countedAgoMinutes": 1291,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-03",
      "name": "Toilet Roll 9-pack",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 13,
      "countedAgoMinutes": 1172,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-04",
      "name": "Bin Bags 20-pack",
      "unit": "box",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 24,
      "countedAgoMinutes": 4459,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-05",
      "name": "Kitchen Foil 30m",
      "unit": "box",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 10,
      "countedAgoMinutes": 392,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-06",
      "name": "Cling Film 30m",
      "unit": "box",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 12,
      "countedAgoMinutes": 81,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-07",
      "name": "Baking Paper 20m",
      "unit": "box",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 30,
      "countedAgoMinutes": 1169,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-08",
      "name": "Sponges 4-pack",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 13,
      "countedAgoMinutes": 240,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-09",
      "name": "J-Cloths 10-pack",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 3819,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-10",
      "name": "Air Freshener 300ml",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 16,
      "countedAgoMinutes": 280,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf B",
      "sku": "HT-02-11",
      "name": "Scourers 6-pack",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 27,
      "countedAgoMinutes": 203,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-01",
      "name": "Toothpaste 100ml",
      "unit": "tube",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 5,
      "countedAgoMinutes": 961,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-02",
      "name": "Toothbrush 2-pack",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 20,
      "countedAgoMinutes": 1235,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-03",
      "name": "Shampoo 400ml",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 7,
      "countedAgoMinutes": 88,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-04",
      "name": "Conditioner 400ml",
      "unit": "bottle",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 8,
      "countedAgoMinutes": 741,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-05",
      "name": "Shower Gel 500ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 24,
      "countedAgoMinutes": 404,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-06",
      "name": "Hand Wash 300ml",
      "unit": "bottle",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 2,
      "countedAgoMinutes": 199,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-07",
      "name": "Bar Soap 4-pack",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 11,
      "countedAgoMinutes": 178,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-08",
      "name": "Deodorant 150ml",
      "unit": "can",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 33,
      "countedAgoMinutes": 3064,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-09",
      "name": "Razors 5-pack",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 29,
      "countedAgoMinutes": 3615,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-10",
      "name": "Cotton Pads 100-pack",
      "unit": "bag",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 8,
      "countedAgoMinutes": 2811,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-11",
      "name": "Tissues Pocket 10-pack",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 13,
      "countedAgoMinutes": 4529,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-12",
      "name": "Wet Wipes 80-pack",
      "unit": "pack",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 14,
      "countedAgoMinutes": 383,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf C",
      "sku": "HT-03-13",
      "name": "Sunscreen SPF30 200ml",
      "unit": "bottle",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 10,
      "countedAgoMinutes": 211,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-01",
      "name": "Nappies Size 4 30-pack",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 1,
      "countedAgoMinutes": 733,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-02",
      "name": "Baby Wipes 3x64",
      "unit": "pack",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 32,
      "countedAgoMinutes": 564,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-03",
      "name": "Baby Shampoo 300ml",
      "unit": "bottle",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 22,
      "countedAgoMinutes": 1356,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-04",
      "name": "Cat Food Tins 4-pack",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 4,
      "countedAgoMinutes": 377,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-05",
      "name": "Dog Food Tins 4-pack",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 2,
      "countedAgoMinutes": 802,
      "notes": "Low at the last count"
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-06",
      "name": "Dog Treats 150g",
      "unit": "bag",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 26,
      "countedAgoMinutes": 249,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-07",
      "name": "Cat Treats 60g",
      "unit": "bag",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 9,
      "countedAgoMinutes": 226,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-08",
      "name": "Bird Seed 1kg",
      "unit": "bag",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 20,
      "countedAgoMinutes": 827,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-09",
      "name": "Pet Poo Bags 60-pack",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 12,
      "countedAgoMinutes": 4577,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-10",
      "name": "LED Light Bulb 2-pack",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 6,
      "countedAgoMinutes": 569,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-11",
      "name": "AA Batteries 4-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 15,
      "countedAgoMinutes": 856,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-12",
      "name": "AAA Batteries 4-pack",
      "unit": "pack",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 29,
      "countedAgoMinutes": 2316,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-13",
      "name": "USB-C Charger 20W",
      "unit": "each",
      "reorderLevel": 12,
      "targetLevel": 36,
      "quantity": 27,
      "countedAgoMinutes": 2124,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-14",
      "name": "Earphones Wired",
      "unit": "each",
      "reorderLevel": 10,
      "targetLevel": 30,
      "quantity": 30,
      "countedAgoMinutes": 97,
      "notes": ""
    },
    {
      "section": "Household & Toiletries",
      "shelf": "Aisle 3, shelf D",
      "sku": "HT-04-15",
      "name": "Phone Case Universal",
      "unit": "each",
      "reorderLevel": 8,
      "targetLevel": 24,
      "quantity": 14,
      "countedAgoMinutes": 351,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-01",
      "name": "Whole Milk 1L Case of 6",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 2,
      "countedAgoMinutes": 1979,
      "notes": "Low at the last count"
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-02",
      "name": "Semi-Skimmed Milk 2L Case of 6",
      "unit": "case",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 14,
      "countedAgoMinutes": 1083,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-03",
      "name": "Still Water 1.5L Case of 6",
      "unit": "case",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 16,
      "countedAgoMinutes": 1091,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-04",
      "name": "Cola 1.25L Case of 6",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 3,
      "countedAgoMinutes": 1346,
      "notes": "Low at the last count"
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-05",
      "name": "Baked Beans 400g Case of 12",
      "unit": "case",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 14,
      "countedAgoMinutes": 3925,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-06",
      "name": "Chopped Tomatoes 400g Case of 12",
      "unit": "case",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 4,
      "countedAgoMinutes": 1850,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-07",
      "name": "Pasta 500g Case of 12",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 11,
      "countedAgoMinutes": 4694,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 1",
      "sku": "BR-01-08",
      "name": "Basmati Rice 1kg Case of 6",
      "unit": "case",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 6,
      "countedAgoMinutes": 1910,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-01",
      "name": "Washing Powder 2kg Case of 4",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 2,
      "countedAgoMinutes": 658,
      "notes": "Low at the last count"
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-02",
      "name": "Toilet Roll 9-pack Case of 6",
      "unit": "case",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 5,
      "countedAgoMinutes": 983,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-03",
      "name": "Kitchen Roll 2-pack Case of 6",
      "unit": "case",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 9,
      "countedAgoMinutes": 206,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-04",
      "name": "Nappies Size 4 Case of 4",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 1,
      "countedAgoMinutes": 5336,
      "notes": "Low at the last count"
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-05",
      "name": "Dog Food Tins Case of 12",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 8,
      "countedAgoMinutes": 240,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-06",
      "name": "Cat Food Tins Case of 12",
      "unit": "case",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 8,
      "countedAgoMinutes": 246,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-07",
      "name": "Crisps Multipack Case of 12",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 5,
      "countedAgoMinutes": 321,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 2",
      "sku": "BR-02-08",
      "name": "Chocolate Bars Case of 24",
      "unit": "case",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 6,
      "countedAgoMinutes": 1372,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-01",
      "name": "Carrier Bags Roll",
      "unit": "roll",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 14,
      "countedAgoMinutes": 1314,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-02",
      "name": "Price Tags Roll",
      "unit": "roll",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 12,
      "countedAgoMinutes": 2622,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-03",
      "name": "Receipt Rolls 10-pack",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 3,
      "countedAgoMinutes": 2555,
      "notes": "Low at the last count"
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-04",
      "name": "Shelf Labels Roll",
      "unit": "roll",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 12,
      "countedAgoMinutes": 637,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-05",
      "name": "Duct Tape 50m",
      "unit": "roll",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 10,
      "countedAgoMinutes": 1161,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-06",
      "name": "String Roll",
      "unit": "roll",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 9,
      "countedAgoMinutes": 3054,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-07",
      "name": "Packing Tape 6-pack",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 8,
      "countedAgoMinutes": 1823,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-08",
      "name": "Cleaning Cloths 12-pack",
      "unit": "pack",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 4,
      "countedAgoMinutes": 875,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-09",
      "name": "Bin Liners Case",
      "unit": "box",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 8,
      "countedAgoMinutes": 460,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-10",
      "name": "LED Light Bulbs Case of 12",
      "unit": "case",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 7,
      "countedAgoMinutes": 2817,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-11",
      "name": "AA Batteries Case of 24",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 10,
      "countedAgoMinutes": 730,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 3",
      "sku": "BR-03-12",
      "name": "Charger Cables Case of 12",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 10,
      "countedAgoMinutes": 278,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-01",
      "name": "Dried Yeast 56g Tray",
      "unit": "tray",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": null,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-02",
      "name": "Icing Sugar 500g Case of 8",
      "unit": "case",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": 4,
      "countedAgoMinutes": 1282,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-03",
      "name": "Sunscreen SPF30 Case of 12",
      "unit": "case",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 12,
      "countedAgoMinutes": 533,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-04",
      "name": "Bird Seed 1kg Sack",
      "unit": "sack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 9,
      "countedAgoMinutes": 1343,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-05",
      "name": "Paneer 225g Tray",
      "unit": "tray",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": 5,
      "countedAgoMinutes": 4165,
      "notes": "Low at the last count"
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-06",
      "name": "Seasonal Chocolate Box",
      "unit": "box",
      "reorderLevel": 3,
      "targetLevel": 9,
      "quantity": null,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-07",
      "name": "Gift Bags 10-pack",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": null,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-08",
      "name": "Gift Wrap Roll",
      "unit": "roll",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 14,
      "countedAgoMinutes": 3006,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-09",
      "name": "Birthday Cards Assorted",
      "unit": "each",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": null,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-10",
      "name": "Wrapping Paper 2-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 17,
      "countedAgoMinutes": 203,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-11",
      "name": "Dinner Candles 6-pack",
      "unit": "pack",
      "reorderLevel": 4,
      "targetLevel": 12,
      "quantity": null,
      "countedAgoMinutes": null,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-12",
      "name": "Disposable Cups 50-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 12,
      "countedAgoMinutes": 175,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-13",
      "name": "Paper Plates 50-pack",
      "unit": "pack",
      "reorderLevel": 6,
      "targetLevel": 18,
      "quantity": 16,
      "countedAgoMinutes": 954,
      "notes": ""
    },
    {
      "section": "Backroom",
      "shelf": "Bay 4",
      "sku": "BR-04-14",
      "name": "Napkins 100-pack",
      "unit": "pack",
      "reorderLevel": 5,
      "targetLevel": 15,
      "quantity": 6,
      "countedAgoMinutes": 441,
      "notes": ""
    }
  ],
  "walks": [
    {
      "section": "Drinks & Dairy",
      "note": "When it is quiet, count the milk and drinks chillers first.",
      "status": "in_progress",
      "createdAgoMinutes": 26,
      "startedAgoMinutes": 24,
      "completedAgoMinutes": null,
      "counts": [
        {
          "sku": "DD-01-01",
          "quantity": 14,
          "note": "",
          "countedAgoMinutes": 21
        },
        {
          "sku": "DD-01-02",
          "quantity": 11,
          "note": "",
          "countedAgoMinutes": 20
        },
        {
          "sku": "DD-01-03",
          "quantity": 2,
          "note": "",
          "countedAgoMinutes": 19
        },
        {
          "sku": "DD-01-04",
          "quantity": 9,
          "note": "",
          "countedAgoMinutes": 18
        },
        {
          "sku": "DD-01-05",
          "quantity": 10,
          "note": "",
          "countedAgoMinutes": 17
        },
        {
          "sku": "DD-01-06",
          "quantity": 8,
          "note": "",
          "countedAgoMinutes": 16
        },
        {
          "sku": "DD-01-07",
          "quantity": 7,
          "note": "",
          "countedAgoMinutes": 15
        },
        {
          "sku": "DD-01-08",
          "quantity": 11,
          "note": "",
          "countedAgoMinutes": 14
        },
        {
          "sku": "DD-01-09",
          "quantity": 4,
          "note": "",
          "countedAgoMinutes": 13
        },
        {
          "sku": "DD-01-10",
          "quantity": 16,
          "note": "",
          "countedAgoMinutes": 12
        },
        {
          "sku": "DD-01-11",
          "quantity": 14,
          "note": "",
          "countedAgoMinutes": 11
        },
        {
          "sku": "DD-01-12",
          "quantity": 18,
          "note": "",
          "countedAgoMinutes": 10
        },
        {
          "sku": "DD-01-13",
          "quantity": 7,
          "note": "",
          "countedAgoMinutes": 9
        },
        {
          "sku": "DD-01-14",
          "quantity": 5,
          "note": "",
          "countedAgoMinutes": 8
        },
        {
          "sku": "DD-01-15",
          "quantity": 9,
          "note": "",
          "countedAgoMinutes": 7
        },
        {
          "sku": "DD-01-16",
          "quantity": 6,
          "note": "",
          "countedAgoMinutes": 6
        },
        {
          "sku": "DD-01-17",
          "quantity": 8,
          "note": "",
          "countedAgoMinutes": 5
        },
        {
          "sku": "DD-01-18",
          "quantity": 7,
          "note": "",
          "countedAgoMinutes": 4
        },
        {
          "sku": "DD-01-19",
          "quantity": 16,
          "note": "",
          "countedAgoMinutes": 3
        },
        {
          "sku": "DD-01-20",
          "quantity": 13,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-01-21",
          "quantity": 4,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-01",
          "quantity": 4,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-02",
          "quantity": 7,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-03",
          "quantity": 3,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-04",
          "quantity": 9,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-05",
          "quantity": 10,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-06",
          "quantity": 0,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-07",
          "quantity": 8,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-08",
          "quantity": 5,
          "note": "",
          "countedAgoMinutes": 2
        },
        {
          "sku": "DD-02-09",
          "quantity": 0,
          "note": "",
          "countedAgoMinutes": 2
        }
      ]
    },
    {
      "section": "Backroom",
      "note": "When it is quiet, check bays 3 and 4 for overstock and damaged packaging.",
      "status": "requested",
      "createdAgoMinutes": 25,
      "startedAgoMinutes": null,
      "completedAgoMinutes": null,
      "counts": []
    },
    {
      "section": "Front of Store",
      "note": "Count the promo display and window fridge before opening.",
      "status": "done",
      "createdAgoMinutes": 210,
      "startedAgoMinutes": 200,
      "completedAgoMinutes": 140,
      "counts": [
        {
          "sku": "FS-01-01",
          "quantity": 4,
          "note": "",
          "countedAgoMinutes": 150
        },
        {
          "sku": "FS-01-02",
          "quantity": 5,
          "note": "",
          "countedAgoMinutes": 157
        },
        {
          "sku": "FS-01-03",
          "quantity": 3,
          "note": "",
          "countedAgoMinutes": 164
        },
        {
          "sku": "FS-01-04",
          "quantity": 7,
          "note": "",
          "countedAgoMinutes": 171
        },
        {
          "sku": "FS-01-05",
          "quantity": 4,
          "note": "",
          "countedAgoMinutes": 178
        },
        {
          "sku": "FS-01-06",
          "quantity": 9,
          "note": "",
          "countedAgoMinutes": 185
        }
      ]
    }
  ],
  "logs": [
    {
      "area": "Drinks & Dairy",
      "machine": "Upright Fridge",
      "logType": "failure",
      "issueType": "electrical",
      "description": "Thermostat drifting, sensor replaced",
      "agoMinutes": 1700
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Upright Fridge",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 1660
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Upright Fridge",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Condenser frozen over, defrosted",
      "agoMinutes": 1500
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Upright Fridge",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 1460
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Chilled Shelving",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Shelf clip snapped, replaced",
      "agoMinutes": 2900
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Chilled Shelving",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 2885
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Chilled Shelving",
      "logType": "failure",
      "issueType": "safety",
      "description": "Loose price rail hanging into aisle, fixed",
      "agoMinutes": 4200
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Chilled Shelving",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 4190
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Milk Cage",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Wheel castor loose, tightened",
      "agoMinutes": 5600
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Milk Cage",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 5590
    },
    {
      "area": "Front of Store",
      "machine": "Window Fridge",
      "logType": "failure",
      "issueType": "electrical",
      "description": "Compressor fan noisy, cleaned and reseated",
      "agoMinutes": 1100
    },
    {
      "area": "Front of Store",
      "machine": "Window Fridge",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 1065
    },
    {
      "area": "Front of Store",
      "machine": "Window Fridge",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Door seal split, replaced",
      "agoMinutes": 3200
    },
    {
      "area": "Front of Store",
      "machine": "Window Fridge",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 3155
    },
    {
      "area": "Front of Store",
      "machine": "Checkout Counter",
      "logType": "failure",
      "issueType": "software",
      "description": "Card reader not responding, restarted",
      "agoMinutes": 2400
    },
    {
      "area": "Front of Store",
      "machine": "Checkout Counter",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 2388
    },
    {
      "area": "Front of Store",
      "machine": "Checkout Counter",
      "logType": "failure",
      "issueType": "software",
      "description": "Till screen frozen after update, rebooted",
      "agoMinutes": 5100
    },
    {
      "area": "Front of Store",
      "machine": "Checkout Counter",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 5082
    },
    {
      "area": "Front of Store",
      "machine": "Promo Display",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Display wobbling, foot tightened",
      "agoMinutes": 8000
    },
    {
      "area": "Front of Store",
      "machine": "Promo Display",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 7990
    },
    {
      "area": "Dry Goods",
      "machine": "Aisle 1 Shelving",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Upright bolt loose, tightened",
      "agoMinutes": 6400
    },
    {
      "area": "Dry Goods",
      "machine": "Aisle 1 Shelving",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 6388
    },
    {
      "area": "Dry Goods",
      "machine": "Aisle 2 Shelving",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Shelf bracket bent, swapped",
      "agoMinutes": 8800
    },
    {
      "area": "Dry Goods",
      "machine": "Aisle 2 Shelving",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 8780
    },
    {
      "area": "Dry Goods",
      "machine": "Pallet Stack",
      "logType": "failure",
      "issueType": "safety",
      "description": "Pallet leaning, restacked",
      "agoMinutes": 7400
    },
    {
      "area": "Dry Goods",
      "machine": "Pallet Stack",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 7375
    },
    {
      "area": "Household & Toiletries",
      "machine": "Aisle 3 Shelving",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Shelf edge chipped, replaced",
      "agoMinutes": 9800
    },
    {
      "area": "Household & Toiletries",
      "machine": "Aisle 3 Shelving",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 9785
    },
    {
      "area": "Household & Toiletries",
      "machine": "Cleaning Cupboard",
      "logType": "failure",
      "issueType": "electrical",
      "description": "Light flickering, tube replaced",
      "agoMinutes": 11200
    },
    {
      "area": "Household & Toiletries",
      "machine": "Cleaning Cupboard",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 11180
    },
    {
      "area": "Backroom",
      "machine": "Stockroom Shelving",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Bay shelf corner loose, reinforced",
      "agoMinutes": 12600
    },
    {
      "area": "Backroom",
      "machine": "Stockroom Shelving",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 12550
    },
    {
      "area": "Backroom",
      "machine": "Chest Freezer",
      "logType": "failure",
      "issueType": "electrical",
      "description": "Freezer alarm beeping, door switch adjusted",
      "agoMinutes": 8200
    },
    {
      "area": "Backroom",
      "machine": "Chest Freezer",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 8170
    },
    {
      "area": "Backroom",
      "machine": "Chest Freezer",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Ice build-up on lid, defrosted",
      "agoMinutes": 13800
    },
    {
      "area": "Backroom",
      "machine": "Chest Freezer",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 13740
    },
    {
      "area": "Backroom",
      "machine": "Roll Cage Bay",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Cage wheel stuck, replaced",
      "agoMinutes": 10400
    },
    {
      "area": "Backroom",
      "machine": "Roll Cage Bay",
      "logType": "resolution",
      "issueType": "resolution",
      "description": "",
      "agoMinutes": 10385
    },
    {
      "area": "Drinks & Dairy",
      "machine": "Chilled Shelving",
      "logType": "failure",
      "issueType": "mechanical",
      "description": "Shelf 2 price rail snapped and hanging, waiting for bracket",
      "agoMinutes": 40
    }
  ],
  "users": [
    {
      "email": "manager@cornerstore.demo",
      "name": "Shop Manager",
      "role": "manager"
    },
    {
      "email": "staff@cornerstore.demo",
      "name": "Shop Staff",
      "role": "employee"
    },
    {
      "email": "weekend@cornerstore.demo",
      "name": "Weekend Staff",
      "role": "employee"
    }
  ],
  "audit": [
    {
      "action": "add_user",
      "target_email": "staff@cornerstore.demo",
      "performed_by": "manager@cornerstore.demo",
      "agoMinutes": 8600
    },
    {
      "action": "add_user",
      "target_email": "weekend@cornerstore.demo",
      "performed_by": "manager@cornerstore.demo",
      "agoMinutes": 4200
    }
  ]
};
