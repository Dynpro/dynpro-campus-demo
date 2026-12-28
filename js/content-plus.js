/* =========================================================================
   Content extensions (phase 2): sample grades 3, 6 and 10 with
   Grade → Subject → Chapter → Skill detail and NCERT references,
   mixed question types (MCQ, fill-in-the-blank, true/false, numerical)
   with step-by-step solutions, adaptive placement bank, richer textbook
   chapters (video + 3D), AI-tutor knowledge, subscriptions and requests.
   Loaded after content.js and before any curriculum is built.
   ========================================================================= */
(function () {
  'use strict';
  const DB = window.DB;
  const { DETAIL, QSETS } = DB;

  /* ---------------- Question constructors ---------------- */
  const MC = (q, options, answer, hint, explain, steps) => ({ type: 'mcq', q, options, answer, hint, explain, steps });
  const TF = (q, truth, hint, explain, steps) => ({ type: 'tf', q, options: ['True', 'False'], answer: truth ? 0 : 1, hint, explain, steps });
  // q contains "____" where the answer goes; accept lists acceptable answers (case-insensitive)
  const FILL = (q, accept, hint, explain, steps) => ({ type: 'fill', q, accept: [].concat(accept), options: [], answer: null, hint, explain, steps });
  const NUM = (q, value, hint, explain, steps, unit, tol) => ({ type: 'num', q, value, unit: unit || '', tol: tol || 0, options: [], answer: null, hint, explain, steps });
  DB.Q = { MC, TF, FILL, NUM };

  /* ---------------- Sample grades 3, 6 and 10: skill maps with NCERT refs ---------------- */
  Object.assign(DETAIL, {
    'III|math|Give and Take': [['Adding and Subtracting', [['m3-gt-1', 'Add and subtract 2-digit numbers', '§3.1']]], ['Money Problems', [['m3-gt-2', 'Solve money word problems', '§3.4']]]],
    'III|math|How Many Times?': [['Equal Groups', [['m3-mt-1', 'Multiply using equal groups', '§9.1']]]],
    'III|english|The Magic Garden': [['Reading for Meaning', [['e3-mg-1', 'Understand the story “The Magic Garden”', 'Unit 1']]], ['Words and Grammar', [['e3-mg-2', 'Use naming words (nouns)', 'Unit 1']]]],
    'III|evs|The Plant Fairy': [['Plants Around Us', [['evs3-pf-1', 'Identify parts of a plant', '§2.1']]]],
    'VI|math|Knowing Our Numbers': [['Comparing Numbers', [['m6-kn-1', 'Compare and order large numbers', '§1.2']]], ['Estimation', [['m6-kn-2', 'Estimate and round off numbers', '§1.4']]]],
    'VI|math|Fractions': [['Equivalent Fractions', [['m6-fr-1', 'Find equivalent fractions', '§7.6']]], ['Addition and Subtraction', [['m6-fr-2', 'Add and subtract like fractions', '§7.9']]]],
    'VI|science|Components of Food': [['Nutrients', [['s6-cf-1', 'Identify nutrients and their sources', '§2.1']]], ['Balanced Diet', [['s6-cf-2', 'Balanced diet and deficiency diseases', '§2.3']]]],
    'VI|science|Electricity and Circuits': [['Electric Circuits', [['s6-ec-1', 'Identify open and closed circuits', '§12.3']]], ['Conductors and Insulators', [['s6-ec-2', 'Classify conductors and insulators', '§12.5']]]],
    'VI|english|Who Did Patrick\'s Homework?': [['Reading Comprehension', [['e6-ph-1', 'Understand the story and its characters', 'Unit 1']]], ['Grammar in Context', [['e6-gr-1', 'Use adverbs correctly', 'Unit 1']]]],
    'X|math|Real Numbers': [['Fundamental Theorem of Arithmetic', [['m10-rn-1', 'HCF and LCM by prime factorisation', '§1.2']]], ['Irrational Numbers', [['m10-rn-2', 'Recognise irrational numbers', '§1.3']]]],
    'X|math|Quadratic Equations': [['Solution by Factorisation', [['m10-qe-1', 'Solve quadratic equations by factorisation', '§4.3']]], ['Nature of Roots', [['m10-qe-2', 'Nature of roots using the discriminant', '§4.4']]]],
    'X|math|Arithmetic Progressions': [['nth Term of an AP', [['m10-ap-1', 'Find the nth term of an AP', '§5.3']]], ['Sum of First n Terms', [['m10-ap-2', 'Sum of the first n terms of an AP', '§5.4']]]],
    'X|science|Acids, Bases and Salts': [['Indicators', [['s10-ab-1', 'Identify acids and bases using indicators', '§2.1']]], ['The pH Scale', [['s10-ab-2', 'Use the pH scale', '§2.4']]]],
    'X|science|Life Processes': [['Transportation in Human Beings', [['s10-lp-1', 'Double circulation in the human heart', '§6.4']]]],
    'X|science|Electricity': [['Ohm\'s Law', [['s10-el-1', 'Apply Ohm\'s law', '§11.4']]], ['Resistors in Series and Parallel', [['s10-el-2', 'Equivalent resistance in series and parallel', '§11.6']]]],
    'X|english|A Letter to God': [['Reading Comprehension', [['e10-lg-1', 'Theme and irony in “A Letter to God”', 'Ch 1']]]]
  });
  // add section refs to the existing Class VIII demo skills
  const sec8 = { 'm8-rn-1': '§1.2', 'm8-rn-2': '§1.2.6', 'm8-rn-3': '§1.4', 'm8-le-1': '§2.3', 'm8-le-2': '§2.4', 's8-cell-1': '§8.3', 's8-cell-2': '§8.4', 's8-fp-1': '§11.2', 's8-fp-2': '§11.7', 'm4-mul-1': 'Ch 11', 'evs4-bee-1': 'Ch 5' };
  Object.values(DETAIL).forEach(topics => topics.forEach(t => t[1].forEach(sk => { if (!sk[2] && sec8[sk[0]]) sk[2] = sec8[sk[0]]; })));

  /* ---------------- Question sets (mixed types) ---------------- */
  Object.assign(QSETS, {
    'm3-gt-1': [
      NUM('Add: 46 + 27 = ?', 73, 'Add the ones first: 6 + 7.', '46 + 27 = 73.', ['Ones: 6 + 7 = 13. Write 3, carry 1 ten.', 'Tens: 4 + 2 + 1 (carried) = 7.', 'Answer: 73.']),
      MC('What is 85 − 32?', ['53', '57', '43', '117'], 0, 'Subtract the ones, then the tens.', '85 − 32 = 53.', ['Ones: 5 − 2 = 3', 'Tens: 8 − 3 = 5', 'Answer: 53']),
      TF('39 + 41 = 80', true, 'Add 9 + 1 first.', '9 + 1 = 10, 30 + 40 = 70, so 70 + 10 = 80.', ['9 + 1 = 10', '30 + 40 = 70', '70 + 10 = 80 ✔']),
      FILL('62 − ____ = 40', ['22'], 'What do you take away from 62 to get 40?', '62 − 22 = 40.', ['Count back from 62 to 40', '62 − 20 = 42, then 42 − 2 = 40', 'So the missing number is 22']),
      NUM('Riya had 54 stickers. She gave 18 to her friend. How many are left?', 36, 'This is a take-away problem.', '54 − 18 = 36 stickers.', ['Take away means subtract: 54 − 18', 'Ones: 14 − 8 = 6 (borrow 1 ten)', 'Tens: 4 − 1 = 3 → 36'])
    ],
    'm3-gt-2': [
      NUM('A pencil costs ₹12 and an eraser costs ₹8. How much do both cost together (in ₹)?', 20, 'Add the two prices.', '₹12 + ₹8 = ₹20.', ['Both together means add', '12 + 8 = 20', 'Total = ₹20'], '₹'),
      MC('You have ₹50. A toy costs ₹35. How much money is left?', ['₹15', '₹25', '₹85', '₹10'], 0, 'Subtract the cost from what you have.', '₹50 − ₹35 = ₹15.', ['Money left = money you have − cost', '50 − 35 = 15']),
      TF('Two ₹10 notes and one ₹5 coin make ₹25.', true, 'Add 10 + 10 + 5.', '10 + 10 + 5 = 25.', ['10 + 10 = 20', '20 + 5 = 25 ✔']),
      FILL('₹100 = ____ notes of ₹20', ['5', 'five'], 'Count in 20s up to 100.', '20, 40, 60, 80, 100 → 5 notes.', ['Skip count by 20', '20, 40, 60, 80, 100', 'That is 5 notes'])
    ],
    'm3-mt-1': [
      NUM('There are 4 bags with 5 apples in each. How many apples in all?', 20, 'Add 5 four times, or multiply 4 × 5.', '4 × 5 = 20 apples.', ['Equal groups: 4 groups of 5', '5 + 5 + 5 + 5 = 20', 'So 4 × 5 = 20']),
      MC('3 × 6 is the same as:', ['6 + 6 + 6', '3 + 6', '6 + 3 + 3', '3 + 3'], 0, 'Multiplication is repeated addition.', '3 × 6 means three groups of 6.', ['3 × 6 = 3 groups of 6', '6 + 6 + 6 = 18']),
      TF('7 × 2 = 2 × 7', true, 'Try both on your fingers!', 'Changing the order does not change the product: both are 14.', ['7 × 2 = 14', '2 × 7 = 14', 'Order does not matter ✔']),
      FILL('5 groups of 3 = ____', ['15', 'fifteen'], 'Count 3, 6, 9…', '5 × 3 = 15.', ['3, 6, 9, 12, 15', 'So 5 × 3 = 15'])
    ],
    'e3-mg-1': [
      MC('In “The Magic Garden”, who looked after the garden?', ['The children of the school', 'A king', 'A gardener only', 'The birds'], 0, 'Think about who planted the seeds.', 'The school children planted and cared for the garden.', ['Find the characters in the story', 'The children watered and weeded the garden']),
      TF('The flowers in the story could talk.', true, 'Remember what made the garden “magic”.', 'The flowers spoke to the children. That is the magic of the story.', ['The title says “Magic”', 'The flowers and the children talk together']),
      FILL('Plants need sun, air and ____ to grow.', ['water'], 'What do you pour on plants?', 'Plants need sunlight, air and water.', ['List what plants need', 'Sun ✔ Air ✔ Water ✔'])
    ],
    'e3-mg-2': [
      MC('Which word is a naming word (noun)?', ['garden', 'run', 'happy', 'quickly'], 0, 'A noun names a person, place or thing.', '“Garden” names a place, so it is a noun.', ['Ask: does the word name something?', 'garden → a place ✔']),
      FILL('The ____ sang a sweet song. (bird / blue)', ['bird'], 'Which word names a thing?', '“Bird” is a noun; “blue” describes.', ['Nouns name things', 'bird names an animal ✔']),
      TF('“Jump” is a naming word.', false, 'Is jump a thing or an action?', '“Jump” is an action word (verb), not a noun.', ['Jump is something you do', 'So it is a verb'])
    ],
    'evs3-pf-1': [
      MC('Which part of the plant takes in water from the soil?', ['Roots', 'Leaves', 'Flowers', 'Fruits'], 0, 'This part is under the ground.', 'Roots absorb water and hold the plant firmly.', ['Water is in the soil', 'The part in the soil is the root']),
      TF('Leaves make food for the plant.', true, 'Leaves are the plant\'s kitchen.', 'Leaves use sunlight to make food.', ['Leaves are green', 'They make food using sunlight ✔']),
      FILL('The ____ holds the plant up and carries water to the leaves.', ['stem'], 'It is between the roots and the leaves.', 'The stem supports the plant and carries water.', ['Roots → ? → Leaves', 'The middle part is the stem'])
    ],
    'm6-kn-1': [
      MC('Which is the greatest number?', ['4,08,256', '4,80,256', '4,08,526', '4,00,965'], 1, 'Compare digits from the left.', '4,80,256 has 8 in the ten-thousands place.', ['All have 4 lakhs', 'Compare ten-thousands: 0, 8, 0, 0', '4,80,256 is greatest']),
      NUM('How many thousands make one lakh?', 100, '1 lakh = 1,00,000.', '1,00,000 ÷ 1,000 = 100.', ['1 lakh = 1,00,000', '1,00,000 ÷ 1,000 = 100']),
      TF('In the Indian system, 10 lakh = 1 million.', true, '1 million = 10,00,000.', '10 lakh = 10,00,000 = 1 million.', ['10 lakh = 10,00,000', '1 million = 1,000,000', 'They are equal ✔']),
      FILL('The smallest 5-digit number is ____', ['10000', '10,000'], 'Start with 1 and fill zeros.', 'The smallest 5-digit number is 10,000.', ['5 digits: _ _ _ _ _', 'Smallest first digit is 1', '10,000']),
      MC('Arrange in ascending order: 5,438; 5,348; 5,483', ['5,348 < 5,438 < 5,483', '5,483 < 5,438 < 5,348', '5,438 < 5,348 < 5,483', '5,348 < 5,483 < 5,438'], 0, 'Ascending means smallest first.', 'Compare hundreds: 3 < 4, then tens: 3 < 8.', ['Thousands are equal (5)', 'Hundreds: 3 < 4 → 5,348 is smallest', 'Tens: 3 < 8 → 5,438 < 5,483'])
    ],
    'm6-kn-2': [
      NUM('Round off 7,862 to the nearest hundred.', 7900, 'Look at the tens digit.', 'The tens digit is 6 (≥ 5), so round up to 7,900.', ['Hundreds digit: 8', 'Tens digit 6 ≥ 5 → round up', '7,862 → 7,900']),
      MC('Estimate 389 + 512 to the nearest hundred.', ['900', '800', '1,000', '890'], 0, 'Round each number first.', '400 + 500 = 900.', ['389 ≈ 400', '512 ≈ 500', '400 + 500 = 900']),
      TF('48 rounded to the nearest ten is 40.', false, 'Is 8 less than 5?', '8 ≥ 5, so 48 rounds up to 50.', ['Ones digit: 8', '8 ≥ 5 → round up', '48 → 50']),
      NUM('Estimate 63 × 28 by rounding both to the nearest ten.', 1800, 'Round to 60 and 30.', '60 × 30 = 1,800.', ['63 ≈ 60', '28 ≈ 30', '60 × 30 = 1,800'])
    ],
    'm6-fr-1': [
      MC('Which fraction is equivalent to 2/3?', ['4/6', '3/4', '2/6', '4/9'], 0, 'Multiply numerator and denominator by the same number.', '2/3 = (2×2)/(3×2) = 4/6.', ['Choose a multiplier: 2', 'Numerator: 2 × 2 = 4', 'Denominator: 3 × 2 = 6']),
      FILL('3/5 = ____/20', ['12'], '5 × 4 = 20.', 'Multiply the numerator by 4 too: 3 × 4 = 12.', ['Denominator: 5 → 20 means × 4', 'Numerator: 3 × 4 = 12', '3/5 = 12/20']),
      TF('6/8 in simplest form is 3/4.', true, 'Divide both by their HCF.', 'HCF of 6 and 8 is 2: 6/8 = 3/4.', ['HCF(6, 8) = 2', '6 ÷ 2 = 3, 8 ÷ 2 = 4', 'Simplest form: 3/4']),
      NUM('Find the missing number: 7/9 = 35/?', 45, 'What was 7 multiplied by?', '7 × 5 = 35, so 9 × 5 = 45.', ['35 ÷ 7 = 5', 'Multiply the denominator by 5', '9 × 5 = 45'])
    ],
    'm6-fr-2': [
      MC('2/7 + 3/7 = ?', ['5/7', '5/14', '6/7', '1/7'], 0, 'Same denominators: add the numerators.', '2 + 3 = 5, denominator stays 7.', ['Like fractions: same denominator', 'Add numerators: 2 + 3 = 5', 'Answer: 5/7']),
      FILL('5/8 − 3/8 = ____/8', ['2'], 'Subtract the numerators.', '5 − 3 = 2, so 2/8 (= 1/4).', ['Denominators are equal', 'Numerators: 5 − 3 = 2', '2/8 = 1/4']),
      TF('1/4 + 1/4 = 2/8', false, 'Do we add denominators?', '1/4 + 1/4 = 2/4 = 1/2. Denominators are not added.', ['Keep the denominator: 4', 'Add numerators: 1 + 1 = 2', '2/4 = 1/2 (not 2/8)']),
      NUM('Meena ate 3/10 of a pizza and Arjun ate 4/10. What fraction did they eat together? (Give the numerator out of 10)', 7, 'Add like fractions.', '3/10 + 4/10 = 7/10.', ['3/10 + 4/10', 'Numerators: 3 + 4 = 7', 'Together: 7/10'])
    ],
    's6-cf-1': [
      MC('Which nutrient mainly gives us energy?', ['Carbohydrates', 'Vitamins', 'Minerals', 'Water'], 0, 'Think of rice and chapati.', 'Carbohydrates are the main energy-giving nutrients.', ['Energy-giving foods: rice, wheat, potato', 'They are rich in carbohydrates']),
      TF('Iodine solution turns blue-black in the presence of starch.', true, 'This is the test for starch.', 'Starch + iodine → blue-black colour.', ['Add 2–3 drops of iodine', 'Blue-black colour = starch present ✔']),
      FILL('Proteins are called ____-building foods.', ['body'], 'They help us grow and repair.', 'Proteins are body-building foods.', ['Proteins help growth and repair', 'So they are body-building foods']),
      MC('Which food is a good source of protein?', ['Pulses (dal)', 'Sugar', 'Butter', 'Rice'], 0, 'Think of what is rich in protein for vegetarians.', 'Pulses, eggs, milk and fish are rich in protein.', ['Protein sources: pulses, paneer, eggs', 'Dal is a pulse ✔'])
    ],
    's6-cf-2': [
      MC('Night blindness is caused by deficiency of:', ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Iron'], 0, 'This vitamin is found in carrots.', 'Vitamin A keeps eyes healthy; its lack causes night blindness.', ['Night blindness affects the eyes', 'Vitamin A is needed for good vision']),
      TF('Scurvy is caused by lack of Vitamin C.', true, 'Think of citrus fruits.', 'Vitamin C deficiency causes scurvy (bleeding gums).', ['Citrus fruits give Vitamin C', 'Lack of it → scurvy ✔']),
      FILL('A diet that contains all nutrients in the right amounts is called a ____ diet.', ['balanced'], 'It keeps all nutrients in balance.', 'A balanced diet.', ['All nutrients + roughage + water', 'In the right amounts → balanced diet'])
    ],
    's6-ec-1': [
      MC('A bulb glows only when the circuit is:', ['Closed', 'Open', 'Broken', 'Without a cell'], 0, 'Current needs a complete path.', 'A closed (complete) circuit lets current flow.', ['Current flows in a loop', 'The loop must be complete', 'Closed circuit → bulb glows']),
      TF('A switch is used to open or close a circuit.', true, 'What happens when you press a switch?', 'A switch makes or breaks the circuit.', ['Switch ON → closed circuit', 'Switch OFF → open circuit']),
      FILL('The two terminals of a cell are positive and ____.', ['negative'], 'Opposite of positive.', 'A cell has a positive (+) and a negative (−) terminal.', ['+ terminal: the metal cap', '− terminal: the metal disc'])
    ],
    's6-ec-2': [
      MC('Which of these is a conductor of electricity?', ['Copper wire', 'Rubber', 'Plastic', 'Wood'], 0, 'Electric wires are made of it.', 'Metals like copper allow current to pass.', ['Conductors allow current to flow', 'Metals are good conductors', 'Copper ✔']),
      TF('Our body is an insulator of electricity.', false, 'Why must we never touch live wires?', 'The human body conducts electricity, which is why shocks are dangerous.', ['Electric shock passes through the body', 'So the body is a conductor']),
      FILL('Electricians wear ____ gloves for safety.', ['rubber'], 'It is an insulator.', 'Rubber is an insulator and protects from shocks.', ['Insulators block current', 'Rubber is an insulator'])
    ],
    'e6-ph-1': [
      MC('Who did Patrick\'s homework?', ['A little man (an elf)', 'His mother', 'His teacher', 'His friend'], 0, 'Patrick caught him in the story.', 'A little man (elf) promised to do Patrick\'s homework.', ['Patrick caught a little man', 'The elf offered to do his homework']),
      TF('In the end, Patrick actually did the homework himself.', true, 'Who did the learning?', 'The elf kept asking for help, so Patrick ended up learning and doing it himself.', ['The elf did not know answers', 'Patrick looked them up and learnt ✔']),
      FILL('Patrick hated ____ and wanted someone else to do it.', ['homework'], 'The title gives it away.', 'He hated homework.', ['Read the first paragraph', 'He hated homework'])
    ],
    'e6-gr-1': [
      MC('Choose the adverb: “She sang beautifully.”', ['beautifully', 'sang', 'she', 'song'], 0, 'Adverbs describe how an action is done.', '“Beautifully” tells how she sang.', ['Find the verb: sang', 'How did she sing? beautifully ✔']),
      FILL('He ran ____ to catch the bus. (quick / quickly)', ['quickly'], 'Which word describes the action?', '“Quickly” is an adverb describing “ran”.', ['The verb is “ran”', 'Adverb form: quick + ly = quickly']),
      TF('“Very” is an adverb in “very tall”.', true, 'It tells how tall.', '“Very” modifies the adjective “tall”, so it is an adverb.', ['Adverbs can describe adjectives too', '“very” tells how tall ✔'])
    ],
    'm10-rn-1': [
      NUM('Find the HCF of 96 and 404 using prime factorisation.', 4, 'Write both as products of primes.', '96 = 2⁵ × 3, 404 = 2² × 101, so HCF = 2² = 4.', ['96 = 2 × 2 × 2 × 2 × 2 × 3 = 2⁵ × 3', '404 = 2 × 2 × 101 = 2² × 101', 'Common factor with the smallest power: 2² = 4']),
      NUM('Find the LCM of 6 and 20.', 60, 'Take each prime with its highest power.', '6 = 2 × 3, 20 = 2² × 5, LCM = 2² × 3 × 5 = 60.', ['6 = 2 × 3', '20 = 2² × 5', 'LCM = 2² × 3 × 5 = 60']),
      TF('For any two positive integers a and b, HCF(a, b) × LCM(a, b) = a × b.', true, 'Try with 6 and 20.', 'HCF × LCM = 2 × 60 = 120 = 6 × 20.', ['HCF(6, 20) = 2, LCM = 60', '2 × 60 = 120', '6 × 20 = 120 ✔']),
      MC('The HCF of two consecutive integers is always:', ['1', '2', '0', 'The smaller number'], 0, 'Try 8 and 9.', 'Consecutive integers are co-prime, so HCF = 1.', ['Take 8 and 9', 'Factors of 8: 1, 2, 4, 8; of 9: 1, 3, 9', 'Only common factor: 1']),
      FILL('Every composite number can be expressed as a product of ____ numbers.', ['prime', 'primes'], 'Fundamental Theorem of Arithmetic.', 'Every composite number is a product of primes, uniquely (apart from order).', ['This is the Fundamental Theorem of Arithmetic', 'Factorisation into primes is unique'])
    ],
    'm10-rn-2': [
      MC('Which of these is irrational?', ['√5', '√16', '0.25', '22/7'], 0, 'Is it a perfect square?', '5 is not a perfect square, so √5 is irrational.', ['√16 = 4 (rational)', '0.25 = 1/4, 22/7 are rational', '√5 cannot be written as p/q']),
      TF('The sum of a rational and an irrational number is irrational.', true, 'Try 2 + √3.', 'If r + x were rational, x would be rational: a contradiction.', ['Assume 2 + √3 = p/q', 'Then √3 = p/q − 2 is rational', 'Contradiction, so the sum is irrational']),
      TF('The product of two irrational numbers is always irrational.', false, 'Try √2 × √2.', '√2 × √2 = 2, which is rational.', ['√2 is irrational', '√2 × √2 = 2', '2 is rational, so the statement is false'])
    ],
    'm10-qe-1': [
      MC('Solve x² − 5x + 6 = 0.', ['x = 2, 3', 'x = −2, −3', 'x = 1, 6', 'x = −1, 6'], 0, 'Find two numbers with product 6 and sum −5.', 'x² − 5x + 6 = (x − 2)(x − 3) = 0.', ['Product = 6, sum = −5 → −2 and −3', 'Split: x² − 2x − 3x + 6', '(x − 2)(x − 3) = 0 → x = 2 or 3']),
      NUM('Find the positive root of x² − 49 = 0.', 7, 'Use a² − b² = (a − b)(a + b).', '(x − 7)(x + 7) = 0, so x = 7 or −7.', ['x² − 49 = (x − 7)(x + 7)', 'x − 7 = 0 → x = 7', 'Positive root: 7']),
      NUM('The product of two consecutive positive integers is 306. Find the smaller integer.', 17, 'Let the integers be x and x + 1.', 'x(x + 1) = 306 → x² + x − 306 = 0 → (x + 18)(x − 17) = 0.', ['x(x + 1) = 306', 'x² + x − 306 = 0', 'Factorise: (x − 17)(x + 18) = 0 → x = 17']),
      FILL('A quadratic equation has at most ____ roots.', ['2', 'two'], 'Look at the highest power.', 'Degree 2 → at most 2 roots.', ['The degree of a quadratic is 2', 'So it has at most two roots'])
    ],
    'm10-qe-2': [
      NUM('Find the discriminant of 2x² − 4x + 3 = 0.', -8, 'D = b² − 4ac.', 'D = (−4)² − 4(2)(3) = 16 − 24 = −8.', ['a = 2, b = −4, c = 3', 'b² = 16, 4ac = 24', 'D = 16 − 24 = −8']),
      MC('If D > 0, the roots are:', ['Real and distinct', 'Real and equal', 'Not real', 'Zero'], 0, 'Think of ±√D.', 'A positive discriminant gives two distinct real roots.', ['Roots = (−b ± √D) / 2a', 'D > 0 → √D is real and non-zero', 'Two distinct real roots']),
      TF('x² + 4x + 4 = 0 has two equal real roots.', true, 'Compute D.', 'D = 16 − 16 = 0 → equal roots (x = −2).', ['D = 4² − 4(1)(4) = 0', 'D = 0 → equal roots', 'x = −b/2a = −2'])
    ],
    'm10-ap-1': [
      NUM('Find the 10th term of the AP 2, 7, 12, …', 47, 'aₙ = a + (n − 1)d.', 'a = 2, d = 5: a₁₀ = 2 + 9 × 5 = 47.', ['a = 2, d = 7 − 2 = 5', 'a₁₀ = a + 9d', '2 + 45 = 47']),
      NUM('Which term of the AP 21, 18, 15, … is −81?', 35, 'Solve 21 + (n − 1)(−3) = −81.', '(n − 1)(−3) = −102 → n − 1 = 34 → n = 35.', ['a = 21, d = −3', '21 − 3(n − 1) = −81', 'n − 1 = 34 → n = 35']),
      FILL('In an AP, the difference between consecutive terms is called the common ____.', ['difference'], 'It is denoted by d.', 'The common difference d.', ['aₙ₊₁ − aₙ = d', 'd is the common difference']),
      TF('1, 4, 9, 16, … is an arithmetic progression.', false, 'Check the differences.', 'Differences are 3, 5, 7: not constant, so it is not an AP.', ['4 − 1 = 3', '9 − 4 = 5', 'Differences change → not an AP'])
    ],
    'm10-ap-2': [
      NUM('Find the sum of the first 20 terms of the AP 1, 3, 5, …', 400, 'Sₙ = n/2 [2a + (n − 1)d].', 'S₂₀ = 10 × [2 + 38] = 400.', ['a = 1, d = 2, n = 20', 'S = 20/2 × [2(1) + 19(2)]', '10 × 40 = 400']),
      NUM('Find the sum of the first 100 natural numbers.', 5050, 'Use n(n + 1)/2.', '100 × 101 / 2 = 5050.', ['Sₙ = n(n + 1)/2', '100 × 101 = 10,100', '10,100 ÷ 2 = 5050']),
      MC('If the first term is 5 and the last term is 45 for 9 terms, the sum is:', ['225', '450', '250', '405'], 0, 'Sₙ = n/2 (a + l).', 'S = 9/2 × (5 + 45) = 225.', ['Sₙ = n/2 (a + l)', '9/2 × 50', '= 225'])
    ],
    's10-ab-1': [
      MC('Blue litmus turns red in:', ['An acid', 'A base', 'Water', 'Salt solution'], 0, 'Acids turn blue litmus red.', 'Acids change blue litmus to red.', ['Litmus is a natural indicator', 'Acid: blue → red', 'Base: red → blue']),
      TF('Phenolphthalein turns pink in a basic solution.', true, 'It is colourless in acids.', 'Phenolphthalein is colourless in acid and pink in base.', ['In acid: colourless', 'In base: pink ✔']),
      FILL('The reaction between an acid and a base to give salt and water is called ____.', ['neutralisation', 'neutralization'], 'The acid and base cancel each other.', 'Acid + Base → Salt + Water is neutralisation.', ['HCl + NaOH → NaCl + H₂O', 'This is a neutralisation reaction']),
      NUM('In a titration, 10 mL of 0.1 M NaOH exactly neutralises 10 mL of HCl. What is the molarity of HCl? (in M)', 0.1, 'M₁V₁ = M₂V₂.', '0.1 × 10 = M × 10 → M = 0.1 M.', ['Moles of NaOH = 0.1 × 10 mL', 'At neutralisation: M(HCl) × 10 = 0.1 × 10', 'M(HCl) = 0.1 M'], 'M', 0.001)
    ],
    's10-ab-2': [
      MC('A solution with pH 2 is:', ['Strongly acidic', 'Weakly basic', 'Neutral', 'Strongly basic'], 0, 'pH below 7 is acidic.', 'pH 2 is far below 7, so it is strongly acidic.', ['pH < 7 → acidic', 'Lower pH → stronger acid', 'pH 2 → strongly acidic']),
      NUM('What is the pH of pure water at 25 °C?', 7, 'It is neutral.', 'Pure water is neutral with pH 7.', ['[H⁺] = [OH⁻] in pure water', 'Neutral pH = 7']),
      TF('Tooth decay starts when the pH of the mouth falls below 5.5.', true, 'Bacteria produce acids.', 'Enamel corrodes below pH 5.5.', ['Bacteria break down sugar into acids', 'pH below 5.5 corrodes enamel ✔'])
    ],
    's10-lp-1': [
      MC('Which chamber pumps oxygenated blood to the body?', ['Left ventricle', 'Right ventricle', 'Left atrium', 'Right atrium'], 0, 'It has the thickest wall.', 'The left ventricle pumps oxygen-rich blood into the aorta.', ['Oxygenated blood enters the left atrium from the lungs', 'It passes to the left ventricle', 'The left ventricle pumps it into the aorta']),
      TF('In double circulation, blood passes through the heart twice in one complete cycle.', true, 'Pulmonary + systemic circuits.', 'Blood goes heart → lungs → heart → body → heart.', ['Pulmonary circuit: heart ↔ lungs', 'Systemic circuit: heart ↔ body', 'Twice through the heart ✔']),
      FILL('Blood vessels that carry blood away from the heart are called ____.', ['arteries', 'artery'], 'A for Away.', 'Arteries carry blood away from the heart.', ['Arteries: away from the heart', 'Veins: towards the heart']),
      MC('Valves in the heart:', ['Prevent backflow of blood', 'Make blood red', 'Produce blood cells', 'Store oxygen'], 0, 'Think of one-way doors.', 'Valves ensure blood flows in one direction.', ['Blood must flow one way', 'Valves close to stop backflow'])
    ],
    's10-el-1': [
      NUM('A bulb draws 0.5 A from a 6 V battery. What is its resistance (in Ω)?', 12, 'R = V / I.', 'R = 6 / 0.5 = 12 Ω.', ['Ohm\'s law: V = IR', 'R = V / I', '6 ÷ 0.5 = 12 Ω'], 'Ω'),
      NUM('What current flows through a 20 Ω resistor connected to 10 V? (in A)', 0.5, 'I = V / R.', 'I = 10 / 20 = 0.5 A.', ['I = V / R', '10 ÷ 20', '= 0.5 A'], 'A', 0.01),
      TF('If the voltage across a resistor doubles, the current also doubles.', true, 'V ∝ I at constant R.', 'At constant resistance, I is directly proportional to V.', ['V = IR with R fixed', 'Double V → double I ✔']),
      FILL('The SI unit of resistance is the ____.', ['ohm', 'ohms', 'Ω'], 'Named after Georg Simon Ohm.', 'Resistance is measured in ohms (Ω).', ['Unit of resistance: ohm', 'Symbol: Ω'])
    ],
    's10-el-2': [
      NUM('Find the equivalent resistance of 5 Ω, 10 Ω and 15 Ω in series (in Ω).', 30, 'In series, add them.', 'R = 5 + 10 + 15 = 30 Ω.', ['Series: R = R₁ + R₂ + R₃', '5 + 10 + 15', '= 30 Ω'], 'Ω'),
      NUM('Two 6 Ω resistors are connected in parallel. Find the equivalent resistance (in Ω).', 3, '1/R = 1/R₁ + 1/R₂.', '1/R = 1/6 + 1/6 = 1/3, so R = 3 Ω.', ['1/R = 1/6 + 1/6', '1/R = 2/6 = 1/3', 'R = 3 Ω'], 'Ω'),
      TF('Household appliances are connected in parallel.', true, 'Each needs the full voltage and its own switch.', 'Parallel connection gives each appliance the same voltage.', ['Each appliance gets 220 V', 'One can be switched off independently ✔'])
    ],
    'e10-lg-1': [
      MC('Lencho wrote his letter to:', ['God', 'The postmaster', 'His friend', 'The village chief'], 0, 'Read the title.', 'Lencho had complete faith in God and wrote to him for help.', ['Hailstorm destroyed his crop', 'He wrote a letter to God']),
      TF('The postmaster sent Lencho all 100 pesos he asked for.', false, 'How much money was collected?', 'The postmaster could collect only about 70 pesos.', ['Lencho asked for 100 pesos', 'The postmaster collected about 70', 'So the statement is false']),
      FILL('Lencho called the post office employees a bunch of ____.', ['crooks'], 'It is the ironic ending.', 'He believed God sent 100 pesos and the employees stole the rest. That is the irony.', ['Lencho never doubted God', 'He blamed the post office: “a bunch of crooks”'])
    ]
  });

  // mixed-type additions to existing demo skills (so Aarav and Diya see every question type)
  const add = (id, list) => { if (QSETS[id]) QSETS[id].push(...list); };
  add('m8-rn-1', [FILL('Every integer is a ____ number because it can be written with denominator 1.', ['rational'], 'Think p/q with q = 1.', '5 = 5/1, so every integer is rational.', ['Write 5 as 5/1', 'It has the form p/q, q ≠ 0', 'So integers are rational numbers']),
    NUM('Find the value of 3/4 + (−1/4).', 0.5, 'Same denominator: add the numerators.', '(3 − 1)/4 = 2/4 = 1/2 = 0.5', ['Denominators are both 4', '3 + (−1) = 2 → 2/4', 'Simplify: 1/2 = 0.5'], '', 0.001)]);
  add('m8-le-1', [NUM('Solve: 5x − 3 = 3x + 7. x = ?', 5, 'Collect x terms on one side.', '2x = 10, so x = 5.', ['Subtract 3x from both sides: 2x − 3 = 7', 'Add 3 to both sides: 2x = 10', 'Divide by 2: x = 5']),
    TF('x = 2 is the solution of 4x + 1 = 9.', true, 'Substitute and check.', '4(2) + 1 = 9 ✔', ['Put x = 2: 4 × 2 + 1', '= 9 ✔'])]);
  add('m8-le-2', [NUM('The sum of two consecutive numbers is 63. Find the smaller number.', 31, 'Let the numbers be x and x + 1.', 'x + x + 1 = 63 → 2x = 62 → x = 31.', ['Let the numbers be x and x + 1', '2x + 1 = 63', '2x = 62 → x = 31'])]);
  add('m8-sq-1', [NUM('What is the square of 15?', 225, 'Multiply 15 by itself.', '15 × 15 = 225.', ['15 × 15', '= 15 × 10 + 15 × 5', '= 150 + 75 = 225'])]);
  add('m8-cq-1', [NUM('A price rises from ₹400 to ₹460. What is the percentage increase?', 15, 'Increase ÷ original × 100.', '60/400 × 100 = 15%.', ['Increase = 460 − 400 = 60', '60 ÷ 400 = 0.15', '0.15 × 100 = 15%'], '%')]);
  add('s8-cell-1', [TF('The nucleus controls the activities of the cell.', true, 'It is called the control centre.', 'The nucleus contains genetic material and controls cell activities.', ['The nucleus has chromosomes', 'It directs all cell activities ✔']),
    FILL('Cells were first observed by Robert ____ in 1665.', ['Hooke'], 'He looked at a slice of cork.', 'Robert Hooke observed cork cells in 1665.', ['A slice of cork under a microscope', 'Robert Hooke named them “cells”'])]);
  add('s8-fp-2', [NUM('A force of 50 N acts on an area of 2 m². What is the pressure (in Pa)?', 25, 'Pressure = Force ÷ Area.', '50 ÷ 2 = 25 Pa.', ['P = F / A', 'P = 50 N ÷ 2 m²', 'P = 25 Pa'], 'Pa')]);
  add('e8-gr-1', [FILL('She ____ (go) to school every day.', ['goes'], 'Simple present, third person singular.', '“She goes”: add -es with he/she/it.', ['Habitual action → simple present', 'She/he/it → add -s/-es', 'go → goes'])]);
  add('m4-mul-1', [NUM('Each box has 12 crayons. How many crayons are in 6 boxes?', 72, 'Multiply 12 × 6.', '12 × 6 = 72 crayons.', ['12 × 6 = (10 × 6) + (2 × 6)', '60 + 12', '= 72']), TF('9 × 4 = 36', true, 'Count in 9s four times.', '9, 18, 27, 36 ✔', ['9 × 1 = 9', '9 × 2 = 18, 9 × 3 = 27', '9 × 4 = 36'])]);
  add('m4-fr-1', [FILL('Half of 10 is ____', ['5', 'five'], 'Share 10 into 2 equal parts.', '10 ÷ 2 = 5.', ['Half means 2 equal parts', '10 ÷ 2 = 5'])]);
  add('evs4-bee-1', [TF('Honeybees make honey from the nectar of flowers.', true, 'Think of what bees collect.', 'Bees collect nectar and turn it into honey.', ['Bees visit flowers', 'They collect nectar → honey ✔'])]);

  // question bank: include the new sets with their real types and grades
  const typeName = { mcq: 'MCQ', tf: 'True / False', fill: 'Fill in the blank', num: 'Numerical' };
  const gradeOf = sid => { const m = /^[a-z]+(\d+)-/.exec(sid); const n = m ? +m[1] : 8; return { 3: 'III', 4: 'IV', 6: 'VI', 8: 'VIII', 10: 'X' }[n] || 'VIII'; };
  const subOf = sid => sid.startsWith('evs') ? 'evs' : sid[0] === 'm' ? 'math' : sid[0] === 's' ? 'science' : 'english';
  const existing = new Set(DB.questionBank.map(q => q.q));
  let qn = DB.questionBank.length + 1;
  Object.entries(QSETS).forEach(([sid, list]) => list.forEach((x, i) => {
    if (existing.has(x.q)) return;
    const sub = subOf(sid);
    DB.questionBank.push(Object.assign({ id: 'QB' + String(qn++).padStart(3, '0'), skill: sid, subject: sub, grade: gradeOf(sid), type: typeName[x.type || 'mcq'], difficulty: ['Easy', 'Medium', 'Hard'][(i + sid.length) % 3], bloom: ['Remember', 'Understand', 'Apply', 'Analyse'][(i * 3 + sid.length) % 4], author: sub === 'math' ? 'T01' : sub === 'science' ? 'T02' : sub === 'evs' ? 'T06' : 'T03', uses: (i * 5 + sid.length * 3) % 19 }, x, { answer: x.answer == null ? null : x.answer, options: x.options || [] }));
  }));

  /* ---------------- Textbooks: sample grades + richer chapters ---------------- */
  const CH = DB.CH;
  DB.textbooks.push(
    { id: 'tb-m6', title: 'Mathematics', series: 'NCERT Textbook', grade: 'VI', subject: 'math', color1: '#4F46E5', color2: '#818CF8', chapters: CH['VI|math'], rich: true },
    { id: 'tb-s6', title: 'Science', series: 'NCERT Textbook', grade: 'VI', subject: 'science', color1: '#0D9488', color2: '#5EEAD4', chapters: CH['VI|science'], rich: true },
    { id: 'tb-e6', title: 'Honeysuckle', series: 'English Reader', grade: 'VI', subject: 'english', color1: '#DB2777', color2: '#F472B6', chapters: CH['VI|english'] },
    { id: 'tb-e10', title: 'First Flight', series: 'English Reader', grade: 'X', subject: 'english', color1: '#BE185D', color2: '#F472B6', chapters: CH['X|english'] },
    { id: 'tb-m3', title: 'Math-Magic', series: 'Mathematics', grade: 'III', subject: 'math', color1: '#6366F1', color2: '#A5B4FC', chapters: CH['III|math'] },
    { id: 'tb-evs3', title: 'Looking Around', series: 'EVS Textbook', grade: 'III', subject: 'evs', color1: '#65A30D', color2: '#BEF264', chapters: CH['III|evs'], rich: true },
    { id: 'tb-e3', title: 'Marigold', series: 'English Reader', grade: 'III', subject: 'english', color1: '#EA580C', color2: '#FDBA74', chapters: CH['III|english'] }
  );
  ['tb-s10', 'tb-m10'].forEach(id => { const b = DB.textbooks.find(x => x.id === id); if (b) b.rich = true; });
  const BP = DB.BOOKPAGES;
  // enrich existing chapters with video demonstrations and embedded 3D models
  const cell = BP['tb-s8|Cell — Structure and Functions'];
  if (cell) { cell[0].video = { title: 'How Robert Hooke discovered cells', dur: '4:12' }; cell[2].model = 'cell'; }
  const rn = BP['tb-m8|Rational Numbers']; if (rn) rn[0].video = { title: 'Rational numbers on the number line', dur: '6:05' };
  const fp = BP['tb-s8|Force and Pressure']; if (fp) fp[2].lab = { key: 'ohm', label: 'Explore forces and circuits in the Virtual Lab' };
  Object.assign(BP, {
    'tb-s10|Life Processes': [
      { heading: '6.1 What are Life Processes?', body: '<p>The maintenance functions of living organisms must go on even when they are not doing anything particular. The processes which together perform this maintenance job are called <b>life processes</b>: nutrition, respiration, transportation and excretion.</p><p>Since these processes are essential to prevent damage and breakdown, energy is needed for them. This energy comes from the food that the individual organism takes in.</p>', video: { title: 'Life processes: an overview', dur: '5:40' }, callout: 'Think and Discuss: why is movement not a reliable sign of life in plants?' },
      { heading: '6.4 Transportation in Human Beings', body: '<p>Blood is the fluid connective tissue that transports food, oxygen and waste. The <b>heart</b> is a muscular organ about the size of our fist. It has <b>four chambers</b>: two atria that receive blood and two ventricles that pump it out.</p><p>Oxygen-rich blood from the lungs enters the <b>left atrium</b>, passes into the <b>left ventricle</b> and is pumped to the body through the <b>aorta</b>. Deoxygenated blood returns through the <b>vena cava</b> to the <b>right atrium</b>, then the right ventricle pumps it to the lungs.</p>', model: 'heart', callout: 'Rotate the 3D heart and click each chamber to see its role.' },
      { heading: '6.4.1 Double Circulation', body: '<p>Blood goes through the heart <b>twice</b> during each cycle in mammals and birds. This is called <b>double circulation</b>. The separation of the right and left sides of the heart prevents oxygenated and deoxygenated blood from mixing, allowing a highly efficient supply of oxygen to the body.</p><div class="formula">Body → Vena cava → RA → RV → Lungs → LA → LV → Aorta → Body</div>', callout: 'Practise: Skill S10.5.1, Double circulation in the human heart.' }
    ],
    'tb-s10|Electricity': [
      { heading: '11.4 Ohm\'s Law', body: '<p>Georg Simon Ohm found that the electric current <b>I</b> flowing through a metallic wire is directly proportional to the potential difference <b>V</b> across its ends, provided its temperature remains the same.</p><div class="formula">V = I × R</div><p>Here R is a constant for the given wire at a given temperature and is called its <b>resistance</b>. Its SI unit is the <b>ohm (Ω)</b>.</p>', video: { title: 'Verifying Ohm\'s law in the lab', dur: '7:18' }, lab: { key: 'ohm', label: 'Verify Ohm\'s law in the Virtual Lab' }, callout: 'Activity 11.1: plot V against I. What shape is the graph?' },
      { heading: '11.6 Resistors in Series and Parallel', body: '<p>When resistors are joined end to end (<b>series</b>), the same current flows through each and the equivalent resistance is their sum: R = R₁ + R₂ + R₃.</p><p>When resistors are connected in <b>parallel</b>, the potential difference across each is the same and 1/R = 1/R₁ + 1/R₂ + 1/R₃. Household circuits use parallel connections.</p>', figure: 'circuit', callout: 'Practise: Skill S10.11.2, Equivalent resistance.' }
    ],
    'tb-s10|Acids, Bases and Salts': [
      { heading: '2.1 Understanding the Chemical Properties of Acids and Bases', body: '<p>Acids are sour in taste and change the colour of blue litmus to red. Bases are bitter and change red litmus to blue. Substances like <b>litmus</b>, <b>phenolphthalein</b> and <b>methyl orange</b> are called <b>indicators</b>.</p><p>When an acid reacts with a base, salt and water are formed. This is a <b>neutralisation</b> reaction: NaOH + HCl → NaCl + H₂O.</p>', video: { title: 'Indicators and neutralisation', dur: '5:02' }, lab: { key: 'titration', label: 'Perform an acid–base titration in the Virtual Lab' }, callout: 'Activity 2.1: test solutions with litmus, phenolphthalein and methyl orange.' },
      { heading: '2.4 How Strong are Acid or Base Solutions?', body: '<p>We can measure the strength of acids and bases using a universal indicator and the <b>pH scale</b> (0 to 14). pH 7 is neutral, values below 7 are acidic and values above 7 are basic. The pH of our mouth falls below 5.5 when bacteria break down sugar, which leads to tooth decay.</p>', callout: 'Practise: Skill S10.2.2, Use the pH scale.' }
    ],
    'tb-m10|Real Numbers': [
      { heading: '1.2 The Fundamental Theorem of Arithmetic', body: '<p>Every composite number can be expressed (factorised) as a product of primes, and this factorisation is <b>unique</b>, apart from the order in which the prime factors occur.</p><div class="formula">96 = 2⁵ × 3 &nbsp;&nbsp; 404 = 2² × 101</div><p>HCF = product of the smallest power of each common prime factor; LCM = product of the greatest power of each prime factor involved.</p>', video: { title: 'Prime factorisation, HCF and LCM', dur: '6:30' }, callout: 'Remember: HCF(a, b) × LCM(a, b) = a × b.' },
      { heading: '1.3 Revisiting Irrational Numbers', body: '<p>A number s is called <b>irrational</b> if it cannot be written in the form p/q, where p and q are integers and q ≠ 0. Examples: √2, √3, π.</p><p>The sum or difference of a rational and an irrational number is irrational, and the product and quotient of a non-zero rational and an irrational number is irrational.</p>', callout: 'Think: is √2 × √2 rational or irrational?' }
    ],
    'tb-s6|Components of Food': [
      { heading: '2.1 What do Different Food Items Contain?', body: '<p>The major nutrients in our food are <b>carbohydrates, proteins, fats, vitamins and minerals</b>. In addition, food contains <b>dietary fibre</b> and <b>water</b>.</p><p>We can test for starch using iodine solution: a blue-black colour shows starch is present.</p>', video: { title: 'Testing food for starch, protein and fat', dur: '4:45' }, callout: 'Activity: test a potato slice with dilute iodine solution.' },
      { heading: '2.3 Balanced Diet', body: '<p>The diet that contains all the nutrients our body needs, in the right quantities, along with a good amount of roughage and water, is called a <b>balanced diet</b>. Lack of nutrients over a long period causes <b>deficiency diseases</b>, e.g. scurvy (vitamin C) and night blindness (vitamin A).</p>', callout: 'Plan a balanced meal for one day. Which food groups did you include?' }
    ],
    'tb-s6|Electricity and Circuits': [
      { heading: '12.3 An Electric Circuit', body: '<p>A <b>cell</b> has two terminals: positive (+) and negative (−). When the terminals are connected to a bulb through wires, current flows and the bulb glows. This complete path is a <b>closed circuit</b>. If the path is broken, it is an <b>open circuit</b> and the bulb does not glow.</p>', figure: 'circuit', lab: { key: 'ohm', label: 'Build a circuit in the Virtual Lab' }, callout: 'Safety: never experiment with the electric supply at home.' }
    ],
    'tb-evs3|The Plant Fairy': [
      { heading: 'Meet the Plant Fairy 🌱', body: '<p>Look around your school. How many different plants can you see? Some are <b>tall trees</b>, some are <b>small shrubs</b>, and some are tiny <b>herbs</b>! 🌳🌿</p><p>Every plant has <b>roots</b>, a <b>stem</b> and <b>leaves</b>. Many plants also have flowers and fruits.</p>', video: { title: 'Parts of a plant song', dur: '2:30' }, figure: 'generic', callout: '🎨 Draw your favourite plant and label its parts.' },
      { heading: 'What Does Each Part Do?', body: '<p><b>Roots</b> drink water from the soil. 💧 The <b>stem</b> carries water up to the leaves. The <b>leaves</b> make food using sunlight. ☀️</p>', model: 'cell', callout: '🔍 Zoom into a leaf cell to see the tiny green chloroplasts!' }
    ]
  });

  /* ---------------- Adaptive placement bank (difficulty 1–3) ---------------- */
  const P = DB.placement;
  const lv = (p, levels) => p.questions.forEach((q, i) => { q.level = levels[i]; q.strand = p.strandOf[i]; });
  lv(P.math, [2, 1, 1, 3, 1, 2, 1, 2, 2, 1]);
  lv(P.science, [1, 2, 2, 1, 1, 2, 2, 1]);
  lv(P.english, [1, 2, 2, 2, 3, 1]);
  const more = (p, list) => list.forEach(([strand, level, q]) => { q.level = level; q.strand = strand; p.questions.push(q); p.strandOf.push(strand); });
  more(P.math, [
    [0, 3, MC('Which of these is irrational?', ['√7', '0.75', '−4/9', '√25'], 0, '', '√7 is not a perfect square.')],
    [0, 2, MC('HCF of 24 and 36 is:', ['12', '6', '72', '4'], 0, '', '24 = 2³×3, 36 = 2²×3² → HCF = 12.')],
    [1, 2, MC('If 2(x − 3) = 10, x =', ['8', '5', '2', '13'], 0, '', 'x − 3 = 5 → x = 8.')],
    [1, 3, MC('Roots of x² − 7x + 12 = 0 are:', ['3 and 4', '2 and 6', '−3 and −4', '1 and 12'], 0, '', '(x − 3)(x − 4) = 0.')],
    [2, 3, MC('Each interior angle of a regular hexagon is:', ['120°', '108°', '135°', '90°'], 0, '', '(6 − 2) × 180 / 6 = 120°.')],
    [3, 1, MC('Perimeter of a square of side 6 cm:', ['24 cm', '36 cm', '12 cm', '18 cm'], 0, '', '4 × 6 = 24 cm.')],
    [3, 3, MC('Curved surface area of a cylinder (r = 7, h = 10), π = 22/7:', ['440 cm²', '220 cm²', '1540 cm²', '154 cm²'], 0, '', '2πrh = 2 × 22/7 × 7 × 10 = 440.')],
    [4, 3, MC('Median of 3, 9, 4, 7, 12:', ['7', '4', '9', '6'], 0, '', 'Ordered: 3, 4, 7, 9, 12 → 7.')]
  ]);
  more(P.science, [
    [0, 3, MC('Double circulation means blood passes through the heart:', ['Twice per cycle', 'Once per cycle', 'Only in fish', 'Never'], 0, '', 'Pulmonary + systemic circuits.')],
    [1, 3, MC('pH of a strong base is close to:', ['13', '7', '1', '5'], 0, '', 'Strong bases have high pH.')],
    [2, 3, MC('A 2 kg body accelerates at 3 m/s². Net force:', ['6 N', '1.5 N', '5 N', '0.67 N'], 0, '', 'F = ma = 6 N.')],
    [3, 2, MC('Resistance of a wire 6 V, 2 A is:', ['3 Ω', '12 Ω', '8 Ω', '4 Ω'], 0, '', 'R = V/I = 3 Ω.')],
    [3, 3, MC('Two 4 Ω resistors in parallel give:', ['2 Ω', '8 Ω', '4 Ω', '1 Ω'], 0, '', '1/R = 1/4 + 1/4 → R = 2 Ω.')]
  ]);
  more(P.english, [
    [0, 3, MC('“Ephemeral” most nearly means:', ['Short-lived', 'Eternal', 'Heavy', 'Joyful'], 0, '', 'Ephemeral = lasting a very short time.')],
    [1, 3, MC('Choose the correct form: “If I ___ you, I would apologise.”', ['were', 'was', 'am', 'be'], 0, '', 'Subjunctive: “If I were…”')],
    [2, 2, MC('An author’s purpose in a recipe is usually to:', ['Instruct', 'Entertain', 'Persuade', 'Describe a character'], 0, '', 'Recipes give instructions.')],
    [2, 3, MC('Irony in “A Letter to God” is that Lencho:', ['Suspects the people who helped him', 'Thanks the postmaster', 'Loses faith', 'Gets 100 pesos'], 0, '', 'He calls his helpers “a bunch of crooks”.')]
  ]);
  P.math.ask = 10; P.science.ask = 8; P.english.ask = 6; // questions asked per adaptive test
  P.math.keywords = { 'Number System': ['number', 'rational', 'real', 'fraction', 'integer', 'give and take', 'times'], 'Algebra': ['equation', 'algebra', 'progression', 'quadratic', 'polynomial'], 'Geometry': ['quadrilateral', 'shape', 'triangle', 'geometr', 'angle'], 'Mensuration': ['square', 'mensuration', 'area', 'measure'], 'Data Handling': ['data', 'statistic', 'percent', 'comparing', 'probab'] };
  P.science.keywords = { 'Living World': ['cell', 'life', 'food', 'plant', 'honeybee', 'bee'], 'Matter': ['acid', 'matter', 'material', 'metal', 'chemical'], 'Force & Motion': ['force', 'pressure', 'motion', 'friction'], 'Energy': ['electric', 'sound', 'light', 'energy', 'circuit'] };
  P.english.keywords = { 'Vocabulary': ['meaning', 'naming', 'vocab', 'word'], 'Grammar': ['grammar', 'tense', 'adverb', 'noun'], 'Comprehension': ['story', 'understand', 'comprehension', 'theme', 'infer'] };

  /* ---------------- AI Tutor knowledge base (predefined responses) ---------------- */
  DB.tutor = {
    concepts: [
      { keys: ['rational'], title: 'Rational numbers', explain: 'A rational number is any number you can write as a fraction p/q, where p and q are integers and q is not zero. That includes integers (5 = 5/1), fractions (3/4) and decimals that end or repeat (0.25, 0.333…).', example: '−3/7, 0, 5 and 0.5 are rational. √2 and π are not, because they cannot be written as p/q.', analogy: 'Think of rational numbers as “ratio numbers”: anything you can share out exactly with whole-number parts.' },
      { keys: ['linear equation', 'solve equations', 'equation'], title: 'Linear equations', explain: 'A linear equation is a balance. Whatever you do to one side, do to the other. Move the variable terms to one side and constants to the other, then divide by the coefficient.', example: '5x − 3 = 3x + 7 → 2x = 10 → x = 5.', analogy: 'Like a see-saw: add or remove the same weight on both sides and it stays level.' },
      { keys: ['cell', 'organelle'], title: 'The cell', explain: 'The cell is the basic structural and functional unit of life. Its main parts are the cell membrane (gatekeeper), cytoplasm (jelly where reactions happen) and nucleus (control centre). Plant cells also have a cell wall, chloroplasts and a large vacuole.', example: 'An onion peel shows rectangular cells with a clear cell wall and a dark nucleus.', analogy: 'A cell is like a tiny factory: the nucleus is the manager, mitochondria are power stations and the membrane is the security gate.' },
      { keys: ['force', 'pressure'], title: 'Force and pressure', explain: 'A force is a push or pull. Pressure is the force acting on a unit area: Pressure = Force ÷ Area. The same force spread over a smaller area gives more pressure.', example: '50 N on 2 m² gives 25 Pa; the same 50 N on 0.5 m² gives 100 Pa.', analogy: 'A sharp knife cuts better than a blunt one because its edge has a tiny area, so the pressure is high.' },
      { keys: ['fraction', 'halves', 'quarters'], title: 'Fractions', explain: 'A fraction shows parts of a whole. The bottom number (denominator) tells how many equal parts; the top (numerator) tells how many parts we take. Equivalent fractions are made by multiplying or dividing top and bottom by the same number.', example: '2/3 = 4/6 = 6/9. To add like fractions, add the numerators: 2/7 + 3/7 = 5/7.', analogy: 'A pizza cut into 8 slices: eating 3 slices means you ate 3/8 of the pizza.' },
      { keys: ['multipl', 'times', 'equal groups', 'tables'], title: 'Multiplication', explain: 'Multiplication is quick repeated addition of equal groups. 4 × 5 means four groups of five.', example: '12 × 6 = (10 × 6) + (2 × 6) = 60 + 12 = 72.', analogy: 'If each of 4 friends has 5 marbles, count 5, 10, 15, 20 to find the total.' },
      { keys: ['add', 'subtract', 'money', 'give and take'], title: 'Adding and subtracting', explain: 'Line up ones under ones and tens under tens. Add or subtract the ones first; carry or borrow a ten when needed.', example: '46 + 27: ones 6 + 7 = 13 (write 3, carry 1); tens 4 + 2 + 1 = 7 → 73.', analogy: 'Carrying is like trading 10 one-rupee coins for a ten-rupee note.' },
      { keys: ['honeybee', 'bee'], title: 'Honeybees', explain: 'Honeybees live together in a hive. The queen lays eggs, worker bees collect nectar and make honey, and drones help the queen. Honey is stored in six-sided wax cells.', example: 'Anita in your EVS book became the “Honey Girl” of her village by keeping bees.', analogy: 'A hive is like a busy town where everyone has a job.' },
      { keys: ['plant', 'roots', 'stem', 'leaf', 'leaves'], title: 'Parts of a plant', explain: 'Roots take in water and hold the plant. The stem carries water and supports the plant. Leaves make food using sunlight, air and water.', example: 'When you water a plant, the roots drink it and the stem carries it up to the leaves.', analogy: 'Roots are like straws, the stem is a pipe and leaves are the kitchen.' },
      { keys: ['quadratic', 'discriminant', 'roots'], title: 'Quadratic equations', explain: 'A quadratic has the form ax² + bx + c = 0. Solve by factorisation, completing the square or the quadratic formula x = (−b ± √D)/2a, where D = b² − 4ac tells the nature of the roots.', example: 'x² − 5x + 6 = (x − 2)(x − 3) = 0 → x = 2 or 3. D = 25 − 24 = 1 > 0, so two distinct real roots.', analogy: 'The discriminant is a “root detector”: positive means two roots, zero means one repeated root, negative means no real roots.' },
      { keys: ['progression', 'nth term', 'ap'], title: 'Arithmetic progressions', explain: 'An AP is a list where each term increases by the same common difference d. nth term: aₙ = a + (n − 1)d. Sum: Sₙ = n/2 [2a + (n − 1)d].', example: '2, 7, 12, … has a = 2 and d = 5, so a₁₀ = 2 + 9 × 5 = 47.', analogy: 'Like climbing stairs with equal steps: you can tell the height of any step without counting each one.' },
      { keys: ['hcf', 'lcm', 'prime', 'real numbers', 'irrational'], title: 'Real numbers, HCF and LCM', explain: 'Every composite number is a unique product of primes (Fundamental Theorem of Arithmetic). HCF uses the smallest powers of common primes; LCM uses the greatest powers of all primes.', example: '96 = 2⁵ × 3 and 404 = 2² × 101 → HCF = 2² = 4.', analogy: 'Prime factors are the LEGO bricks every number is built from.' },
      { keys: ['acid', 'base', 'ph', 'indicator', 'titration', 'neutral'], title: 'Acids, bases and pH', explain: 'Acids turn blue litmus red; bases turn red litmus blue. pH below 7 is acidic, 7 is neutral and above 7 is basic. Acid + base → salt + water (neutralisation). In a titration, phenolphthalein turns pink at the end point.', example: 'NaOH + HCl → NaCl + H₂O. With M₁V₁ = M₂V₂, 10 mL of 0.1 M NaOH neutralises 10 mL of 0.1 M HCl.', analogy: 'pH is like a see-saw between H⁺ and OH⁻ ions, with 7 as the level middle.' },
      { keys: ['heart', 'circulation', 'blood', 'life processes'], title: 'The human heart', explain: 'The heart has four chambers. The right side pumps deoxygenated blood to the lungs; the left side pumps oxygenated blood to the body. Blood passes through the heart twice per cycle: double circulation.', example: 'Body → vena cava → right atrium → right ventricle → lungs → left atrium → left ventricle → aorta → body.', analogy: 'The heart is two pumps side by side: one for the lungs and one for the whole body.' },
      { keys: ['ohm', 'electric', 'resist', 'circuit', 'current'], title: 'Electricity and Ohm\'s law', explain: 'Current flows only in a closed circuit. Ohm\'s law: V = I × R. In series resistances add; in parallel, 1/R = 1/R₁ + 1/R₂.', example: 'A 6 V battery and 12 Ω bulb: I = 6/12 = 0.5 A.', analogy: 'Voltage is the water pressure, current is the flow and resistance is how narrow the pipe is.' },
      { keys: ['food', 'nutrient', 'diet', 'vitamin'], title: 'Components of food', explain: 'Carbohydrates and fats give energy, proteins build the body, and vitamins and minerals protect us from disease. A balanced diet has all of them in the right amounts, plus roughage and water.', example: 'Dal-rice-sabzi with curd covers carbohydrates, proteins, vitamins and fats.', analogy: 'Food groups are like a cricket team: you need batters, bowlers and fielders to win.' },
      { keys: ['large numbers', 'knowing our numbers', 'round', 'estimat', 'compare and order'], title: 'Large numbers and estimation', explain: 'Compare large numbers digit by digit from the left. To round, look at the digit to the right of the place you are rounding to: 5 or more rounds up.', example: '7,862 to the nearest hundred: tens digit 6 ≥ 5 → 7,900.', analogy: 'Rounding is like telling the time as “about 8 o’clock” instead of “7:52”.' },
      { keys: ['noun', 'naming', 'adverb', 'grammar', 'tense'], title: 'Grammar essentials', explain: 'Nouns name people, places and things. Verbs show actions. Adverbs describe how, when or where an action happens, and often end in -ly. Tenses show when an action happens.', example: '“The bird (noun) sang (verb) sweetly (adverb).”', analogy: 'Nouns are the actors, verbs are the action and adverbs are the director’s notes.' },
      { keys: ['story', 'comprehension', 'theme', 'irony', 'letter to god', 'patrick', 'magic garden', 'infer'], title: 'Reading for meaning', explain: 'Look for who the characters are, what problem they face and how it is solved. Theme is the big message; irony is when the outcome is the opposite of what is expected.', example: 'In “A Letter to God”, Lencho calls the very people who helped him “a bunch of crooks”: situational irony.', analogy: 'Reading closely is like detective work: every clue in the text points to the meaning.' },
      { keys: ['pendulum', 'oscillation'], title: 'The simple pendulum', explain: 'The time period of a simple pendulum depends only on its length and gravity: T = 2π√(L/g). Mass and (small) amplitude do not change it.', example: 'L = 1 m on Earth: T = 2π√(1/9.81) ≈ 2.0 s.', analogy: 'A longer swing on a playground takes longer to go back and forth.' },
      { keys: ['microscope', 'magnification'], title: 'Using a microscope', explain: 'Total magnification = eyepiece × objective. Start with the lowest power, focus with the coarse knob, then switch to higher power and use only the fine focus.', example: '10× eyepiece with 40× objective = 400× magnification.', analogy: 'Like zooming into a photo on your phone: first find the area, then zoom in and sharpen.' },
      { keys: ['solar', 'planet', 'sun'], title: 'The solar system', explain: 'Eight planets orbit the Sun. The inner planets (Mercury, Venus, Earth, Mars) are rocky; the outer planets (Jupiter, Saturn, Uranus, Neptune) are giants made mostly of gas and ice.', example: 'Jupiter is the largest planet; Mercury is closest to the Sun.', analogy: 'The Sun is like a giant lamp in the middle of a running track, with planets in their own lanes.' }
    ],
    tips: ['Read the question twice and underline what is asked.', 'Try a simpler number first to see the pattern.', 'Draw a quick diagram. It often shows the answer.', 'Check your answer by substituting it back.', 'Eliminate options that are clearly wrong first.']
  };

  /* ---------------- Subscriptions (admin) ---------------- */
  DB.subscription = {
    plans: [
      { id: 'math', name: 'Mathematics', type: 'Per subject', price: 420, color: '#4F46E5', features: ['Skill practice LKG–XII', 'Adaptive placement', 'SmartScore analytics'] },
      { id: 'english', name: 'English & Reading', type: 'Per subject', price: 380, color: '#DB2777', features: ['Levelled reading library', 'Read-aloud & recording', 'Comprehension quizzes'] },
      { id: 'science', name: 'Science', type: 'Per subject', price: 450, color: '#0D9488', features: ['3D models', 'Virtual labs', 'Skill practice VI–XII'] },
      { id: 'core', name: 'Core Bundle', type: 'Bundle', price: 990, color: '#0284C7', features: ['Maths + English + Science', 'Digital textbooks', 'Teacher lesson builder', 'Parent app'] },
      { id: 'campus', name: 'Campus Complete', type: 'Bundle', price: 1490, color: '#7C3AED', features: ['Everything in Core', 'School ERP: attendance, exams, fees', 'AI Tutor', 'Advanced analytics & exports', 'Priority support'], current: true }
    ],
    current: { plan: 'campus', seats: 900, renews: '2027-03-31', started: '2026-04-01', billing: 'Annual', perSeat: 1490, admins: 6, teachers: 60 },
    invoices: [
      { id: 'INV-2026-031', date: '2026-04-01', period: 'Apr 2026 – Sep 2026', amount: 670500, status: 'Paid' },
      { id: 'INV-2026-077', date: '2026-07-15', period: 'Add-on: 50 seats', amount: 37250, status: 'Paid' },
      { id: 'INV-2026-112', date: '2026-10-01', period: 'Oct 2026 – Mar 2027', amount: 670500, status: 'Paid' },
      { id: 'INV-2027-004', date: '2027-01-05', period: 'Add-on: AI Tutor pro voices', amount: 24000, status: 'Upcoming' }
    ],
    compare: [
      ['Skill practice & SmartScore', 'math', 'english', 'science', 'core', 'campus'],
      ['Adaptive placement tests', 'math', 'english', 'science', 'core', 'campus'],
      ['Digital textbooks', 'core', 'campus'],
      ['3D models & virtual labs', 'science', 'core', 'campus'],
      ['Reading & voice recording', 'english', 'core', 'campus'],
      ['Lesson builder & question bank', 'core', 'campus'],
      ['Parent portal & messaging', 'core', 'campus'],
      ['AI Tutor (simulated in POC)', 'campus'],
      ['ERP: attendance, exams, fees, timetable', 'campus'],
      ['Advanced analytics & data export', 'campus']
    ]
  };

  /* ---------------- Parent-access requests and Google Classroom import (teacher) ---------------- */
  DB.parentRequestsSeed = [
    { id: 'PR1', parent: 'Sunita Sharma', relation: 'Mother', email: 'sunita.sharma@mail.example', student: 'STU0801', date: '2026-12-13', note: 'I would like to follow Aarav\'s progress as well.' },
    { id: 'PR2', parent: 'Harish Iyer', relation: 'Father', email: 'harish.iyer@mail.example', student: null, studentName: 'Ananya Iyer', date: '2026-12-12', note: 'New phone; please re-link my account.' },
    { id: 'PR3', parent: 'Lata Mehta', relation: 'Guardian (aunt)', email: 'lata.m@mail.example', student: null, studentName: 'Kabir Mehta', date: '2026-12-11', note: 'Guardian during the parents\' overseas posting.' },
    { id: 'PR4', parent: 'Unknown requester', relation: 'Not specified', email: 'parent2026@mail.example', student: null, studentName: 'Riya Patel', date: '2026-12-10', note: '' }
  ];
  DB.gcClasses = [
    { id: 'gc1', name: 'Grade 8 Maths: Section A', students: ['Ishita Bose', 'Dev Malhotra', 'Tanvi Rao', 'Yash Kulkarni'] },
    { id: 'gc2', name: 'Grade 6 Maths Club', students: ['Aditi Joshi', 'Rehan Khan', 'Mira Das'] },
    { id: 'gc3', name: 'Grade 10 Board Prep', students: ['Kunal Verma', 'Pooja Nair', 'Sameer Gupta', 'Anvi Shah', 'Neel Reddy'] }
  ];
})();
