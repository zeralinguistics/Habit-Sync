# World foods: what is in js/foods-world.js

Written by `build_world.py`; do not edit by hand.

* Dishes (USDA survey foods, FNDDS 2024-10-31): **4,612**
* Ingredients and restaurant food (USDA SR Legacy 2018-04): **2,275**
* Packaged foods (Open Food Facts): **14,689**, of them sold in India **6,969**
* Together **21,575** foods, 2.22 MB

## Left out, and why

| Reason | Rows | For example |
|---|---:|---|
| packaged: not sold in India or an English-speaking market | 54,634 | Salade de lentilles; Tabasco Red Pepper Sauce; Tabasco Rojo |
| SR: technical cut, commodity or processed variant | 2,688 | Whipped topping, frozen, low fat; Cheese, parmesan, low sodium; Tomato and vegetable juice, low sodium |
| SR: group covered by the survey table | 2,624 | Pillsbury Golden Layer Buttermilk Biscuits, Artificial Flavor, refrige; Pillsbury, Cinnamon Rolls with Icing, refrigerated dough; Kraft Foods, Shake N Bake Original Recipe, Coating for Pork, dry |
| packaged: kcal and kJ disagree | 2,237 | Nutella; Crunchy Peanut Butter from unblanched peanuts Salted Stir; Tomato ketchup, tomato |
| packaged: same product under another barcode | 1,847 |  |
| packaged: name in another language | 1,281 | Banana Crème Flavored Oikos Triple Zero; Italian Tomato Purée Double Concentrate; Premium Original Galletas de Soda |
| packaged: no brand | 645 | Sam's purified water; Bakarwadi; Veg hakka |
| packaged: flagged by the database | 497 | Roasted and salted cashew; Cream of Wheat Original 2½ Minute; Brown rice |
| survey: unspecified, school or in-between variant | 458 | Milk, evaporated, NS as to fat content; Yogurt, Greek, NS as to type of milk or flavor; Yogurt, NS as to type of milk or flavor |
| survey: baby food, water, powders and uncategorised | 257 | Milk, human; Baby Toddler food, NFS; Baby Toddler yogurt, plain |
| packaged: no readable English name | 246 | Chocolate Chip Chia 7-Grain & Quinoa bars.  Made in 🇨🇦 from domestic &; Elegant collection a decadent 16 piece private reserve chocolate assor; Boulder Canyon Avocado Oil Classic Sea Salt Kettle Style Potato Chips |
| packaged: outside what this kind of food can be (flour, rice or pulses) | 209 | Tarka Dal; Inner Peas; green lentils in water |
| packaged: energy does not follow from the macros | 134 | Tomato ketchup; Bottled Spring Water; Pizza Flavored Potato Crisps |
| packaged: outside what this kind of food can be (nuts and seeds) | 108 | Pitted Prunes; Organic Quinoa; Arborio Risotto Rice |
| SR: name too long to read | 100 | Sweet Potatoes, french fried, frozen as packaged, salt added in proces; Creamy dressing, made with sour cream and/or buttermilk and oil, reduc; Creamy dressing, made with sour cream and/or buttermilk and oil, reduc |
| survey: name too long to read | 98 | Hot chocolate / cocoa, dry mix, reduced sugar, made with whole or redu; Hot chocolate / cocoa, dry mix, reduced sugar, made with lowfat (1%) o; Hot chocolate / cocoa, reduced sugar, made with lowfat (1%) or fat fre |
| SR: already in the survey table | 97 | Oil, flaxseed, cold pressed; Yeast extract spread; Chicken, meatless, breaded, fried |
| packaged: outside what this kind of food can be (chocolate) | 87 | Fine Hazel Nut Chocolates; Almond Milk Dark Chocolate; NOIR VOLUPTUEUX |
| packaged: outside what this kind of food can be (biscuit or cake) | 85 | Chocolate Chip Cookies; Pound Cake; Madeleine |
| packaged: outside what this kind of food can be (crisps and namkeen) | 85 | Pommes noisettes; MR BEAST BEEF JERKY ORIGINAL; Straight Cut Oven Chips |
| packaged: outside what this kind of food can be (milk or milk drink) | 72 | Coconut Milk; Coconut Milk; Sandwich Processed Cheese Slices |
| packaged: outside what this kind of food can be (yogurt or curd) | 70 | Carrefour Classic Special Pizza; Classic 3-Seed Organic wholegrain crispbread with oilseeds; Light made with Buttermilk |
| packaged: outside what this kind of food can be (soft drink or juice) | 64 | In Sport Go Hydro Lemon Flavour X; Smash!; Maxim Mocha gold |
| packaged: outside what this kind of food can be (bread) | 61 | 6 Ultimate Crumpets; Zephyrhills; Toasted rolls |
| packaged: outside what this kind of food can be (spice) | 54 | Mixed vegetable masala; Aromat; Chicken Tikka Masala & Pilau Rice |
| packaged: fat that chocolate cannot have | 52 | Stripes Bag; Galaxy Instant Hot Chocolate; Gold Standard 100% Whey Double Rich Chocolate |
| packaged: outside what this kind of food can be (noodles, dry) | 51 | Thai Sweet Chilli Egg Noodles; Kabuto Noodles Chicken Ramen; Soba Chili |
| packaged: copies of the product disagree | 49 | Almondmilk; Hot Sauce; Coffee mate French Vanilla |
| packaged: outside what this kind of food can be (oil) | 48 | Organic Popcorn with Organic Extra Virgin Olive Oil; ORIGINAL SALTED POTATO RINGS; Coconut Oil Cooking Spray |
| packaged: carbohydrate that biscuit or cake cannot have | 47 | Chocolate Chip Cookie Dough Frozen Greek Yogurt Bars; Tiramisu; Fraisier |
| packaged: fat that nuts and seeds cannot have | 45 | almond MALK ORGANIC VANILLA; Flohsamen Schalen; Almond |
| packaged: outside what this kind of food can be (pasta, dry) | 40 | Wholewheat Fusilli Pasta; Udon thick noodles; Fusilli |
| packaged: protein that protein powder cannot have | 39 | Vanilla; Classic Choco; Creamy Vanilla Protein |
| packaged: no real name | 38 | milk chocolate; CHOCOLATE; Chocolate |
| packaged: protein that soft drink or juice cannot have | 37 | Chicory Original; Cadbury hot chocolate; Nesquik Chocolate Flavour |
| packaged: outside what this kind of food can be (sauce or ketchup) | 26 | Sriracha Chili Sauce; Classic Yellow Mustard; Original Dijon Mustard |
| sugar above carbohydrate or saturated above total fat | 25 | Unsalted Butter; HAZELNUT SPREAD WITH COCOA; Old Bay Seasoning 12/6 OZ imp |
| packaged: outside what this kind of food can be (honey, syrup or sugar) | 23 | Organic Raw Cane Sugar; Volvic strawberry; ginger with a hint of lemongrass |
| packaged: carbohydrate that cheese or paneer cannot have | 22 | Cheez Whiz; Artichaut gorgonzola noisette; mushroom & mascarpone tortelloni |
| packaged: outside what this kind of food can be (cereal or oats) | 22 | Raisin and Almond Granola; Instant Porridge; INSTANT OATS GOLDEN SYRUP FLAVOUR |
| packaged: protein that flour, rice or pulses cannot have | 21 | Madras Lentils; Basmati Rice; Divine Rice Traditional |
| packaged: fat that ghee or butter cannot have | 21 | Sliced Brioche; Butter Broiche Rolls; Double Chocolate Caramel Cups |
| packaged: incomplete | 20 | Ready salted crisps ; Kesar Rasbari Barfi; Mad Angles Tomato Madness |
| packaged: zero calories without a reason | 18 | Baking Powder; Strawberries; Perrier Citron |
| packaged: carbohydrate that crisps and namkeen cannot have | 18 | SNACK MIX with Macadamia, roasted & salted; Soja Flocken; Lightly Salted Low Fat Corn Cakes |
| parts weigh more than the food | 17 | Porage Oats Traditional Smooth Cut; Fennel Seed Tarallini; kopiko twin (w) 40g |
| packaged: protein that bread cannot have | 16 | Protinex Classic Bitter; premium brown bread; Wheat Sandwich Bread |
| packaged: protein that cheese or paneer cannot have | 15 | Auchan; Prosociano Wedge 150g Violife; MOZZARELLA SHREDS |
| packaged: protein that milk or milk drink cannot have | 15 | SYNTHA-6 Ultra Premium Protein Matrix, Chocolate Milkshake; Masala butter milk; birch tree (w) 33g milk |
| packaged: outside what this kind of food can be (nut butter) | 14 | Reduced Fat Creamy Peanut Butter; healthy grains granola Peanut Butter; MARCO CRUNCHY PEANUT BUTTER |
| packaged: protein that ghee or butter cannot have | 14 | Extra Smooth; Wowbutter Creamy; Tahin-Sesammus |
| packaged: protein that crisps and namkeen cannot have | 14 | Gluten Free Pretzel Sticks; SALINIS - Petits bretzels; Chips crevette |
| impossible number | 14 | Ovaltine Rich Chocolate Flavor; Hot Chocolate Powder; Rooh Afza |
| packaged: outside what this kind of food can be (sweets) | 13 | Raffaello; Fini, Sour Worms Gummy Candy; Ice Breakers Cool Mint |
| packaged: outside what this kind of food can be (cheese or paneer) | 13 | Snacking Cheese; Marmite & Cheese Oatcaķes; Cheese And Chives |
| packaged: protein that nut butter cannot have | 12 | Smooth Peanut Butter; Powdered Peanut Butter; PB2 Original Powdered Peanut Butter |
| packaged: carbohydrate that noodles, dry cannot have | 12 | zupka chińska; Demae Ramen - Chicken; Demae Ramen Beef Flavour |
| packaged: outside what this kind of food can be (protein powder) | 11 | Eat Natural; Vegan Plant Protein Powder; MYPROTEIN Impact Whey Isolate |
| packaged: outside what this kind of food can be (ghee or butter) | 11 | Butter Bite; margarina; British unsalted butter |
| packaged: outside what this kind of food can be (bar) | 11 | Nutrition Bar; Ritebite nutrition bar; Dryfruit Bar |
| SR: energy does not follow from the macros | 9 | Lentils, sprouted, raw; Lentils, sprouted, cooked, stir-fried, without salt; Soybeans, mature seeds, sprouted, cooked, stir-fried |
| packaged: outside what this kind of food can be (milk powder) | 9 | Half And Half Creamer; Coffee Creamer; Sweetened condensed milk |
| packaged: protein that ice cream cannot have | 8 | Calippo Orange; 4 Scottish Raspberry Lollies; Calippo |
| packaged: protein that pasta, dry cannot have | 8 | SPAGHETTI No 3 (GF); Haldiram's Pasta; Multigrain macaroni |
| packaged: outside what this kind of food can be (jam) | 7 | Strawberry Jam; PROTEIN TOTAL FAT pany; Strawberry Jam |
| survey: energy does not follow from the macros | 5 | Oat bran cereal, cooked; Vinegar; Sugar substitute, stevia, powder |
| packaged: protein that cereal or oats cannot have | 5 | Fruity Pebbles; Instant whole-oat pancake mix chocolate chip flavour; Cinnamon Toast Crunch Cereal |
| packaged: fat that honey, syrup or sugar cannot have | 5 | Greek Style Honey; Honey BBQ Beef Jerky; winner sweetened cocoa mix |
| packaged: fat that soft drink or juice cannot have | 5 | Up & Go Protein Energize Vanilla Flavour; Up&Go Protein Energize Choc Hit Flavour; UP & GO PROTEIN ENERGIZE CHOC HIT FLAVOUR |
| packaged: outside what this kind of food can be (drink powder) | 4 | Pumpkin Seed & Flax Granola Cereal; Amulya Dairy Whitener; Pedia Sure Vanilla Delight Flavour |
| packaged: fat that nut butter cannot have | 4 | PEANUT BUTTER FILLED PRETZEL NUGGETS; Peanut Butter Cups minis unwrapped; Choco Hazelnut Butter |
| packaged: protein that honey, syrup or sugar cannot have | 4 | British Wafer Thin Honey Roast Ham; Cadbury Bournvita 200g pet; Ultrafiltered reduce fat milk |
| packaged: protein that noodles, dry cannot have | 4 | RUM-PUM VEG NOODLES; 2 minute noodle; Xpress Instant Noodles Masala Delight |
| packaged: protein that oil cannot have | 3 | Lightly Sea Salted; Jalapeno Cheese Zero Oil Noodles; Alaska Deep Sea Fish Oil Omega 3 |
| packaged: fat that yogurt or curd cannot have | 3 | ORGANIC CULTURED COCONUT; COCONUT MILK CLASSIC; Non-Dairy Coconut Blend Yogurt |
| packaged: outside what this kind of food can be (ice cream) | 3 | Kunafa Crackle Ice Cream Mini; Guava Chilli Medium Fat Ice Cream; choco xplosion ice cream bar |
| survey: same name twice | 2 | Potato, mashed, ready-to-heat; Popsicle |
| packaged: carbohydrate that chocolate cannot have | 2 | HOT CHOCOLATE SMOOTH & CREAMY; Ultimate Dark Chocolate |
| packaged: outside what this kind of food can be (pickle) | 2 | Jalapeno Slices; Air Fried Spicy Dill Pickle |
| packaged: carbohydrate that pasta, dry cannot have | 2 | Pesto pasta style; Noodles & Broth Satay Style |
| packaged: fat that biscuit or cake cannot have | 2 | Twisted Fruit Bites; High protein drink cookies & cream style |
| packaged: protein that nuts and seeds cannot have | 2 | Layka Almond Florentine; organic Quinoa and brown rice |
| packaged: protein that jam cannot have | 1 | Raspberry Jam |
| packaged: fat that milk or milk drink cannot have | 1 | Lemon & Pepper Fish Fillets |
| packaged: fat that flour, rice or pulses cannot have | 1 | Atta Maggi |
| packaged: protein that yogurt or curd cannot have | 1 | Max Salted Caramel Flavoured Yoghurt |
| packaged: carbohydrate that cereal or oats cannot have | 1 | Crunchy Cup Natural Greek Yogurt With Granola |
