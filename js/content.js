/* =========================================================================
   Learning content: curriculum (Grade → Subject → Chapter → Topic → Skill),
   practice question sets, textbooks, reading passages, placement tests.
   ========================================================================= */
(function () {
  'use strict';
  const DB = window.DB;

  /* ---------------- NCERT-aligned chapter lists ---------------- */
  const CH = {
    'LKG|english': ['Letters A to M', 'Letters N to Z', 'Phonic Sounds', 'Rhymes and Stories'],
    'LKG|math': ['Numbers 1 to 10', 'Shapes Around Us', 'Big and Small', 'Patterns'],
    'LKG|evs': ['My Body', 'My Family', 'Animals Around Us', 'Colours and Seasons'],
    'UKG|english': ['Three-Letter Words', 'Sight Words', 'Simple Sentences', 'Story Time'],
    'UKG|math': ['Numbers 1 to 50', 'Addition with Pictures', 'Shapes and Sizes', 'Day and Night'],
    'UKG|evs': ['Plants Around Us', 'Food We Eat', 'Transport', 'Our Helpers'],
    'I|math': ['Shapes and Space', 'Numbers from One to Nine', 'Addition', 'Subtraction', 'Numbers from Ten to Twenty', 'Time', 'Measurement', 'Numbers from 21 to 50', 'Data Handling', 'Patterns'],
    'I|english': ['A Happy Child', 'Three Little Pigs', 'After a Bath', 'The Bubble, the Straw and the Shoe', 'Lalu and Peelu', 'Mittu and the Yellow Mango'],
    'I|evs': ['My Family', 'Plants Around Us', 'Animals Around Us', 'Water', 'Food', 'Our Neighbourhood'],
    'II|math': ['What is Long, What is Round?', 'Counting in Groups', 'How Much Can You Carry?', 'Counting in Tens', 'Patterns', 'Footprints', 'Jugs and Mugs', 'Tens and Ones', 'My Funday', 'Add our Points'],
    'II|english': ['First Day at School', 'Haldi\'s Adventure', 'I am Lucky!', 'I Want', 'A Smile', 'The Wind and the Sun'],
    'III|math': ['Where to Look From', 'Fun with Numbers', 'Give and Take', 'Long and Short', 'Shapes and Designs', 'Fun with Give and Take', 'Time Goes On', 'Who is Heavier?', 'How Many Times?', 'Play with Patterns'],
    'III|english': ['Good Morning', 'The Magic Garden', 'Bird Talk', 'Nina and the Baby Sparrows', 'Little by Little', 'The Enormous Turnip'],
    'III|evs': ['Poonam\'s Day Out', 'The Plant Fairy', 'Water O\' Water!', 'Our First School', 'Chhotu\'s House', 'Foods We Eat'],
    'IV|math': ['Building with Bricks', 'Long and Short', 'A Trip to Bhopal', 'Tick-Tick-Tick', 'The Way the World Looks', 'The Junk Seller', 'Jugs and Mugs', 'Carts and Wheels', 'Halves and Quarters', 'Play with Patterns', 'Tables and Shares', 'How Heavy? How Light?', 'Fields and Fences', 'Smart Charts'],
    'IV|english': ['Wake Up!', 'Neha\'s Alarm Clock', 'Noses', 'The Little Fir Tree', 'Run!', 'Nasruddin\'s Aim', 'Why?', 'Alice in Wonderland'],
    'IV|evs': ['Going to School', 'Ear to Ear', 'A Day with Nandu', 'The Story of Amrita', 'Anita and the Honeybees', 'Omana\'s Journey', 'From the Window', 'Reaching Grandmother\'s House', 'Changing Families', 'Hu Tu Tu, Hu Tu Tu', 'The Valley of Flowers', 'Changing Times'],
    'V|math': ['The Fish Tale', 'Shapes and Angles', 'How Many Squares?', 'Parts and Wholes', 'Does it Look the Same?', 'Be My Multiple, I\'ll Be Your Factor', 'Can You See the Pattern?', 'Mapping Your Way', 'Boxes and Sketches', 'Tenths and Hundredths'],
    'V|english': ['Ice-cream Man', 'Wonderful Waste!', 'Teamwork', 'Flying Together', 'My Shadow', 'Robinson Crusoe Discovers a Footprint'],
    'V|evs': ['Super Senses', 'A Snake Charmer\'s Story', 'From Tasting to Digesting', 'Mangoes Round the Year', 'Seeds and Seeds', 'Every Drop Counts', 'Experiments with Water'],
    'VI|math': ['Knowing Our Numbers', 'Whole Numbers', 'Playing with Numbers', 'Basic Geometrical Ideas', 'Understanding Elementary Shapes', 'Integers', 'Fractions', 'Decimals', 'Data Handling', 'Mensuration', 'Algebra', 'Ratio and Proportion'],
    'VI|science': ['Food: Where Does It Come From?', 'Components of Food', 'Fibre to Fabric', 'Sorting Materials into Groups', 'Separation of Substances', 'Getting to Know Plants', 'Body Movements', 'Motion and Measurement of Distances', 'Light, Shadows and Reflections', 'Electricity and Circuits', 'Fun with Magnets'],
    'VI|english': ['Who Did Patrick\'s Homework?', 'How the Dog Found Himself a New Master!', 'Taro\'s Reward', 'An Indian – American Woman in Space', 'A Different Kind of School', 'Who I Am'],
    'VI|sst': ['What, Where, How and When?', 'From Hunting-Gathering to Growing Food', 'The Earth in the Solar System', 'Globe: Latitudes and Longitudes', 'Understanding Diversity', 'What is Government?'],
    'VII|math': ['Integers', 'Fractions and Decimals', 'Data Handling', 'Simple Equations', 'Lines and Angles', 'The Triangle and its Properties', 'Comparing Quantities', 'Rational Numbers', 'Perimeter and Area', 'Algebraic Expressions', 'Exponents and Powers', 'Symmetry'],
    'VII|science': ['Nutrition in Plants', 'Nutrition in Animals', 'Heat', 'Acids, Bases and Salts', 'Physical and Chemical Changes', 'Respiration in Organisms', 'Transportation in Animals and Plants', 'Reproduction in Plants', 'Motion and Time', 'Electric Current and its Effects', 'Light'],
    'VII|english': ['Three Questions', 'A Gift of Chappals', 'Gopal and the Hilsa Fish', 'The Ashes That Made Trees Bloom', 'Quality', 'Expert Detectives'],
    'VII|sst': ['Tracing Changes Through a Thousand Years', 'New Kings and Kingdoms', 'Environment', 'Inside Our Earth', 'On Equality', 'Role of the Government in Health'],
    'VIII|english': ['The Best Christmas Present in the World', 'The Tsunami', 'Glimpses of the Past', 'Bepin Choudhury\'s Lapse of Memory', 'The Summit Within', 'This is Jody\'s Fawn', 'A Visit to Cambridge', 'A Short Monsoon Diary'],
    'VIII|sst': ['How, When and Where', 'From Trade to Territory', 'Ruling the Countryside', 'Resources', 'Land, Soil, Water, Natural Vegetation and Wildlife', 'Agriculture', 'The Indian Constitution', 'Understanding Secularism'],
    'VIII|cs': ['Computer Networks', 'Introduction to HTML', 'Python Basics', 'Cyber Safety and Ethics'],
    'IX|math': ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Introduction to Euclid\'s Geometry', 'Lines and Angles', 'Triangles', 'Quadrilaterals', 'Circles', 'Heron\'s Formula', 'Surface Areas and Volumes', 'Statistics'],
    'IX|science': ['Matter in Our Surroundings', 'Is Matter Around Us Pure?', 'Atoms and Molecules', 'Structure of the Atom', 'The Fundamental Unit of Life', 'Tissues', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Work and Energy', 'Sound', 'Improvement in Food Resources'],
    'IX|english': ['The Fun They Had', 'The Sound of Music', 'The Little Girl', 'A Truly Beautiful Mind', 'The Snake and the Mirror', 'My Childhood'],
    'IX|history': ['The French Revolution', 'Socialism in Europe and the Russian Revolution', 'Nazism and the Rise of Hitler', 'Forest Society and Colonialism', 'Pastoralists in the Modern World'],
    'IX|geography': ['India – Size and Location', 'Physical Features of India', 'Drainage', 'Climate', 'Natural Vegetation and Wildlife', 'Population'],
    'X|math': ['Real Numbers', 'Polynomials', 'Pair of Linear Equations in Two Variables', 'Quadratic Equations', 'Arithmetic Progressions', 'Triangles', 'Coordinate Geometry', 'Introduction to Trigonometry', 'Some Applications of Trigonometry', 'Circles', 'Areas Related to Circles', 'Surface Areas and Volumes', 'Statistics', 'Probability'],
    'X|science': ['Chemical Reactions and Equations', 'Acids, Bases and Salts', 'Metals and Non-metals', 'Carbon and its Compounds', 'Life Processes', 'Control and Coordination', 'How do Organisms Reproduce?', 'Heredity', 'Light – Reflection and Refraction', 'The Human Eye and the Colourful World', 'Electricity', 'Magnetic Effects of Electric Current', 'Our Environment'],
    'X|english': ['A Letter to God', 'Nelson Mandela: Long Walk to Freedom', 'Two Stories about Flying', 'From the Diary of Anne Frank', 'Glimpses of India', 'Mijbil the Otter'],
    'X|history': ['The Rise of Nationalism in Europe', 'Nationalism in India', 'The Making of a Global World', 'The Age of Industrialisation', 'Print Culture and the Modern World'],
    'X|geography': ['Resources and Development', 'Forest and Wildlife Resources', 'Water Resources', 'Agriculture', 'Minerals and Energy Resources', 'Manufacturing Industries', 'Lifelines of National Economy'],
    'XI|physics': ['Units and Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy and Power', 'System of Particles and Rotational Motion', 'Gravitation', 'Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermal Properties of Matter', 'Thermodynamics', 'Kinetic Theory', 'Oscillations', 'Waves'],
    'XI|chemistry': ['Some Basic Concepts of Chemistry', 'Structure of Atom', 'Classification of Elements and Periodicity', 'Chemical Bonding and Molecular Structure', 'Thermodynamics', 'Equilibrium', 'Redox Reactions', 'Organic Chemistry – Basic Principles', 'Hydrocarbons'],
    'XI|biology': ['The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom', 'Morphology of Flowering Plants', 'Cell: The Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division', 'Photosynthesis in Higher Plants', 'Respiration in Plants', 'Breathing and Exchange of Gases', 'Body Fluids and Circulation'],
    'XI|math': ['Sets', 'Relations and Functions', 'Trigonometric Functions', 'Complex Numbers and Quadratic Equations', 'Linear Inequalities', 'Permutations and Combinations', 'Binomial Theorem', 'Sequences and Series', 'Straight Lines', 'Conic Sections', 'Limits and Derivatives', 'Statistics', 'Probability'],
    'XI|cs': ['Computer Systems and Organisation', 'Introduction to Problem Solving', 'Getting Started with Python', 'Flow of Control', 'Functions', 'Strings', 'Lists, Tuples and Dictionaries', 'Society, Law and Ethics'],
    'XII|physics': ['Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity', 'Moving Charges and Magnetism', 'Magnetism and Matter', 'Electromagnetic Induction', 'Alternating Current', 'Electromagnetic Waves', 'Ray Optics and Optical Instruments', 'Wave Optics', 'Dual Nature of Radiation and Matter', 'Atoms', 'Nuclei', 'Semiconductor Electronics'],
    'XII|chemistry': ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'The d- and f-Block Elements', 'Coordination Compounds', 'Haloalkanes and Haloarenes', 'Alcohols, Phenols and Ethers', 'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules'],
    'XII|biology': ['Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Reproductive Health', 'Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution', 'Human Health and Disease', 'Microbes in Human Welfare', 'Biotechnology: Principles and Processes', 'Biotechnology and its Applications', 'Organisms and Populations', 'Biodiversity and its Conservation'],
    'XII|math': ['Relations and Functions', 'Inverse Trigonometric Functions', 'Matrices', 'Determinants', 'Continuity and Differentiability', 'Application of Derivatives', 'Integrals', 'Application of Integrals', 'Differential Equations', 'Vector Algebra', 'Three Dimensional Geometry', 'Linear Programming', 'Probability'],
    'XII|cs': ['Exception Handling in Python', 'File Handling', 'Stack', 'Queue', 'Sorting', 'Searching', 'Understanding Data', 'Database Concepts', 'Structured Query Language', 'Computer Networks']
  };

  // Detailed topic → skill maps for demo-critical chapters  [topicName, [[skillId, skillName], ...]]
  const DETAIL = {
    'VIII|math|Rational Numbers': [['Properties of Rational Numbers', [['m8-rn-1', 'Identify rational numbers and their properties'], ['m8-rn-2', 'Additive and multiplicative inverses']]], ['Rational Numbers on the Number Line', [['m8-rn-3', 'Find rational numbers between two numbers']]]],
    'VIII|math|Linear Equations in One Variable': [['Solving Equations', [['m8-le-1', 'Solve equations with variables on both sides']]], ['Applications', [['m8-le-2', 'Solve word problems using linear equations']]]],
    'VIII|math|Understanding Quadrilaterals': [['Polygons', [['m8-q-1', 'Angle sum of polygons']]], ['Kinds of Quadrilaterals', [['m8-q-2', 'Properties of parallelograms']]]],
    'VIII|math|Squares and Square Roots': [['Square Numbers', [['m8-sq-1', 'Identify perfect squares and their properties']]], ['Finding Square Roots', [['m8-sq-2', 'Square roots by prime factorisation']]]],
    'VIII|math|Comparing Quantities': [['Percentages', [['m8-cq-1', 'Percentage increase and decrease']]], ['Discounts and Interest', [['m8-cq-2', 'Discount, profit and loss problems']]]],
    'VIII|math|Exponents and Powers': [['Laws of Exponents', [['m8-ex-1', 'Apply laws of exponents with negative powers']]]],
    'VIII|science|Cell — Structure and Functions': [['Discovery and Types of Cells', [['s8-cell-1', 'Identify parts of a cell and their functions']]], ['Plant and Animal Cells', [['s8-cell-2', 'Compare plant and animal cells']]]],
    'VIII|science|Force and Pressure': [['Force – A Push or a Pull', [['s8-fp-1', 'Identify contact and non-contact forces']]], ['Pressure', [['s8-fp-2', 'Calculate pressure and relate it to area']]]],
    'VIII|science|Sound': [['Production and Propagation', [['s8-snd-1', 'Relate frequency, amplitude and pitch']]]],
    'VIII|english|The Best Christmas Present in the World': [['Reading Comprehension', [['e8-bc-1', 'Infer meaning from context']]], ['Grammar in Context', [['e8-gr-1', 'Use tenses correctly']]]],
    'IV|math|Tables and Shares': [['Multiplication Tables', [['m4-mul-1', 'Multiply 2-digit numbers by 1-digit numbers']]], ['Sharing Equally', [['m4-div-1', 'Divide objects into equal groups']]]],
    'IV|math|Halves and Quarters': [['Fractions Around Us', [['m4-fr-1', 'Identify halves and quarters']]]],
    'IV|evs|Anita and the Honeybees': [['Life of Honeybees', [['evs4-bee-1', 'Know about honeybees and their homes']]]],
    'IV|english|Noses': [['Poem Appreciation', [['e4-ns-1', 'Rhyming words and poem meaning']]]]
  };
  // VIII Science uses the classic chapter order including "Cell — Structure and Functions"
  CH['VIII|science'] = ['Crop Production and Management', 'Microorganisms: Friend and Foe', 'Synthetic Fibres and Plastics', 'Materials: Metals and Non-Metals', 'Coal and Petroleum', 'Combustion and Flame', 'Conservation of Plants and Animals', 'Cell — Structure and Functions', 'Reproduction in Animals', 'Force and Pressure', 'Friction', 'Sound', 'Chemical Effects of Electric Current', 'Light'];
  CH['VIII|math'] = ['Rational Numbers', 'Linear Equations in One Variable', 'Understanding Quadrilaterals', 'Data Handling', 'Squares and Square Roots', 'Cubes and Cube Roots', 'Comparing Quantities', 'Algebraic Expressions and Identities', 'Mensuration', 'Exponents and Powers', 'Direct and Inverse Proportions', 'Factorisation', 'Introduction to Graphs'];

  const genericBySubject = {
    english: ['Listening and Speaking', 'Reading for Meaning', 'Vocabulary Builder', 'Grammar Essentials', 'Creative Writing', 'Poetry and Rhythm'],
    math: ['Number Sense', 'Operations', 'Shapes and Space', 'Measurement', 'Patterns', 'Data Handling'],
    evs: ['Family and Friends', 'Plants', 'Animals', 'Food', 'Water', 'Travel'],
    cs: ['Know Your Computer', 'Using the Keyboard and Mouse', 'Fun with Paint', 'Introduction to Coding', 'Internet Safety'],
    science: ['Scientific Method', 'Living World', 'Materials', 'Energy', 'Earth and Space'],
    sst: ['Our Past', 'Our Earth', 'Social and Political Life', 'Map Skills'],
    history: ['Sources of History', 'Ancient Civilisations', 'Medieval India', 'Modern India'],
    geography: ['Maps and Globes', 'Landforms', 'Climate', 'Resources'],
    physics: ['Measurement', 'Motion', 'Energy', 'Waves'],
    chemistry: ['Matter', 'Atomic Structure', 'Reactions', 'Organic Chemistry'],
    biology: ['Cell Biology', 'Genetics', 'Physiology', 'Ecology']
  };

  const cache = {};
  function curriculum(gradeId, subjectId) {
    const key = gradeId + '|' + subjectId;
    if (cache[key]) return cache[key];
    const names = CH[key] || genericBySubject[subjectId] || ['Unit 1', 'Unit 2', 'Unit 3'];
    const g = DB.gradeById[gradeId];
    const letter = { math: 'M', english: 'E', science: 'S', evs: 'EVS', physics: 'P', chemistry: 'C', biology: 'B', sst: 'SS', history: 'H', geography: 'G', cs: 'CS' }[subjectId];
    const gnum = g.num <= 0 ? (g.id === 'LKG' ? 'L' : 'U') : g.num;
    const chapters = names.map((name, ci) => {
      const det = DETAIL[key + '|' + name];
      const topicsSrc = det || [
        ['Introduction to ' + shorten(name), [[null, 'Recall key ideas of ' + shorten(name)]]],
        [shorten(name) + ' in Daily Life', [[null, 'Apply ' + shorten(name).toLowerCase() + ' to real situations']]],
        ['Practice and Review', [[null, 'Mixed review: ' + shorten(name)]]]
      ];
      let sk = 0;
      const topics = topicsSrc.map((t, ti) => ({
        id: key + '|' + ci + '|' + ti, name: t[0],
        skills: t[1].map(s => {
          sk++;
          return { id: s[0] || ('gen-' + gradeId + '-' + subjectId + '-' + ci + '-' + sk), name: s[1], code: letter + gnum + '.' + (ci + 1) + '.' + sk, detailed: !!s[0], subject: subjectId, grade: gradeId, chapter: name, chapterNo: ci + 1, ncert: CH[key] && g.num >= 1 ? 'NCERT ' + g.num + ' · Ch ' + (ci + 1) + (s[2] ? ' · ' + s[2] : '') : null };
        })
      }));
      return { id: key + '|' + ci, no: ci + 1, name, topics, skillCount: topics.reduce((t, x) => t + x.skills.length, 0) };
    });
    cache[key] = chapters;
    return chapters;
  }
  function shorten(n) { return n.length > 34 ? n.split(/[:–—,]/)[0].trim() : n; }
  function allSkills(gradeId, subjectId) {
    return curriculum(gradeId, subjectId).flatMap(c => c.topics.flatMap(t => t.skills));
  }
  function findSkill(id) {
    for (const g of DB.grades) for (const s of DB.gradeSubjects(g.id)) {
      const k = allSkills(g.id, s).find(x => x.id === id);
      if (k) return k;
    }
    return null;
  }

  /* ---------------- Practice question sets ---------------- */
  const Q = (q, options, answer, hint, explain) => ({ q, options, answer, hint, explain });
  const QSETS = {
    'm8-rn-1': [
      Q('Which of the following is NOT a rational number?', ['−3/7', '0', '√2', '5'], 2, 'A rational number can be written as p/q where q ≠ 0 and p, q are integers.', '√2 cannot be written as a fraction of two integers, so it is irrational.'),
      Q('Rational numbers are closed under which operation?', ['Division', 'Subtraction', 'Square root', 'None'], 1, 'Try dividing by zero…', 'The difference of two rational numbers is always rational. Division fails when dividing by 0.'),
      Q('What is the value of (−2/3) × (3/4)?', ['−1/2', '1/2', '−6/7', '−5/12'], 0, 'Multiply numerators and denominators, then simplify.', '(−2 × 3)/(3 × 4) = −6/12 = −1/2.'),
      Q('Which property is shown by a/b + c/d = c/d + a/b?', ['Associativity', 'Closure', 'Commutativity', 'Distributivity'], 2, 'The order of the numbers changes.', 'Changing the order of addends without changing the sum is the commutative property.'),
      Q('The rational number that is equal to its own reciprocal (other than 1) is:', ['0', '−1', '1/2', '2'], 1, 'Reciprocal of x is 1/x. Solve x = 1/x.', 'x² = 1 gives x = 1 or x = −1.'),
      Q('0 is the ____ identity for rational numbers.', ['multiplicative', 'additive', 'divisive', 'none of these'], 1, 'Adding this number leaves any number unchanged.', 'a + 0 = a, so 0 is the additive identity.')
    ],
    'm8-rn-2': [
      Q('The additive inverse of −7/19 is:', ['7/19', '−19/7', '19/7', '−7/19'], 0, 'Add a number to get 0.', '−7/19 + 7/19 = 0.'),
      Q('The multiplicative inverse of −13/19 is:', ['13/19', '−19/13', '19/13', '−13/19'], 1, 'Product should be 1.', '(−13/19) × (−19/13) = 1.'),
      Q('Which number has no multiplicative inverse?', ['1', '−1', '0', '1/2'], 2, 'What times 0 gives 1?', 'No number multiplied by 0 gives 1, so 0 has no reciprocal.'),
      Q('The product of a number and its multiplicative inverse is:', ['0', '1', '−1', 'the number itself'], 1, 'By definition…', 'a × (1/a) = 1.'),
      Q('The additive inverse of 0 is:', ['1', '−1', '0', 'not defined'], 2, '0 + ? = 0', '0 + 0 = 0, so 0 is its own additive inverse.'),
      Q('Reciprocal of (1/3 × −4/5) is:', ['−15/4', '15/4', '−4/15', '4/15'], 0, 'First multiply, then flip.', '1/3 × −4/5 = −4/15; reciprocal is −15/4.')
    ],
    'm8-rn-3': [
      Q('Which of these lies between 1/4 and 1/2?', ['1/5', '3/8', '5/8', '3/4'], 1, 'Find the mean of 1/4 and 1/2.', '(1/4 + 1/2)/2 = 3/8.'),
      Q('How many rational numbers lie between any two distinct rational numbers?', ['None', 'One', 'Ten', 'Infinitely many'], 3, 'You can always find the mean of two numbers.', 'Between any two rational numbers there are infinitely many rational numbers.'),
      Q('Which rational number lies between −1 and 0?', ['−3/2', '1/2', '−1/2', '−2'], 2, 'It must be negative but greater than −1.', '−1/2 is greater than −1 and less than 0.'),
      Q('The mean of 2/3 and 4/5 is:', ['11/15', '6/8', '3/4', '22/15'], 0, 'Add and divide by 2.', '(10/15 + 12/15)/2 = 22/30 = 11/15.'),
      Q('On the number line, −5/4 lies between:', ['0 and 1', '−1 and 0', '−2 and −1', '1 and 2'], 2, '−5/4 = −1.25', '−1.25 lies between −2 and −1.')
    ],
    'm8-le-1': [
      Q('Solve: 2x − 3 = x + 2', ['x = 1', 'x = 5', 'x = −5', 'x = 2'], 1, 'Move x-terms to one side.', '2x − x = 2 + 3 ⇒ x = 5.'),
      Q('Solve: 5x + 9 = 5 + 3x', ['x = 2', 'x = −2', 'x = 7', 'x = −7'], 1, 'Transpose 3x and 9.', '5x − 3x = 5 − 9 ⇒ 2x = −4 ⇒ x = −2.'),
      Q('Solve: 3(t − 3) = 5(2t + 1)', ['t = 2', 't = −2', 't = 14/7', 't = 1'], 1, 'Expand both brackets first.', '3t − 9 = 10t + 5 ⇒ −7t = 14 ⇒ t = −2.'),
      Q('Solve: x/2 − 1/5 = x/3 + 1/4', ['x = 27/10', 'x = 10/27', 'x = 9/2', 'x = 3'], 0, 'Multiply all terms by the LCM 60.', '30x − 12 = 20x + 15 ⇒ 10x = 27 ⇒ x = 27/10.'),
      Q('If 8x − 4 = 3x + 16, then x =', ['4', '5', '2', '−4'], 0, 'Collect like terms.', '5x = 20 ⇒ x = 4.'),
      Q('Solve: 0.6x + 0.8 = 0.28x + 1.16', ['x = 1.125', 'x = 0.5', 'x = 2', 'x = 1.5'], 0, 'Subtract 0.28x and 0.8 from both sides.', '0.32x = 0.36 ⇒ x = 1.125.')
    ],
    'm8-le-2': [
      Q('The sum of two numbers is 95. One exceeds the other by 15. The larger number is:', ['40', '55', '50', '45'], 1, 'Let the smaller be x; larger is x + 15.', '2x + 15 = 95 ⇒ x = 40; larger = 55.'),
      Q('Three consecutive multiples of 8 add up to 888. The smallest is:', ['288', '296', '280', '304'], 0, 'Let them be 8x, 8(x+1), 8(x+2).', '24x + 24 = 888 ⇒ x = 36 ⇒ 288.'),
      Q('Ravi is 3 times as old as his son. In 5 years their ages will add to 66. Son\'s present age is:', ['12', '14', '15', '18'], 1, 'Son = x, Ravi = 3x.', '(x + 5) + (3x + 5) = 66 ⇒ 4x = 56 ⇒ x = 14.'),
      Q('The perimeter of a rectangle is 13 cm and its width is 2 3/4 cm. The length is:', ['3 3/4 cm', '4 cm', '3 1/2 cm', '4 1/4 cm'], 0, '2(l + w) = 13', 'l + 2.75 = 6.5 ⇒ l = 3.75 cm.'),
      Q('A number is 12 more than half of itself. The number is:', ['18', '24', '20', '36'], 1, 'x = x/2 + 12', 'x/2 = 12 ⇒ x = 24.')
    ],
    'm8-sq-1': [
      Q('Which of these is a perfect square?', ['1057', '23453', '7928', '1024'], 3, 'Squares never end in 2, 3, 7 or 8.', '1024 = 32².'),
      Q('The square of an odd number is always:', ['Even', 'Odd', 'Prime', 'Zero'], 1, 'Try 3², 5², 7²…', 'Odd × odd = odd.'),
      Q('How many non-square numbers lie between 9² and 10²?', ['18', '19', '20', '9'], 0, 'Between n² and (n+1)² there are 2n numbers.', '2 × 9 = 18.'),
      Q('The unit digit of 1234² is:', ['4', '6', '8', '2'], 1, 'Look only at the unit digit 4.', '4² = 16, so unit digit is 6.'),
      Q('Which is a Pythagorean triplet?', ['(6, 8, 10)', '(2, 3, 4)', '(5, 6, 7)', '(3, 5, 7)'], 0, 'Check a² + b² = c².', '36 + 64 = 100.')
    ],
    'm8-sq-2': [
      Q('√1764 = ?', ['42', '44', '38', '46'], 0, '1764 = 2² × 3² × 7²', '2 × 3 × 7 = 42.'),
      Q('√6400 = ?', ['80', '800', '64', '8'], 0, '6400 = 64 × 100', '8 × 10 = 80.'),
      Q('Smallest number by which 252 must be multiplied to get a perfect square:', ['7', '3', '2', '14'], 0, '252 = 2² × 3² × 7', 'The 7 is unpaired, so multiply by 7.'),
      Q('√(81/169) = ?', ['9/13', '81/13', '9/169', '3/13'], 0, 'Take square roots of numerator and denominator.', '√81 = 9, √169 = 13.'),
      Q('Smallest number to divide 2028 to get a perfect square:', ['3', '13', '2', '4'], 0, '2028 = 2² × 3 × 13²', 'Divide by the unpaired factor 3.')
    ],
    'm8-cq-1': [
      Q('A price rises from ₹400 to ₹500. Percentage increase is:', ['20%', '25%', '100%', '10%'], 1, 'Increase ÷ original × 100', '100/400 × 100 = 25%.'),
      Q('25% of 360 is:', ['80', '90', '72', '96'], 1, '25% = 1/4', '360/4 = 90.'),
      Q('A school\'s strength fell from 1200 to 1080. The percentage decrease is:', ['10%', '12%', '8%', '11%'], 0, 'Decrease = 120', '120/1200 × 100 = 10%.'),
      Q('Express 3/8 as a percentage.', ['37.5%', '38%', '30%', '3.75%'], 0, 'Multiply by 100.', '3/8 × 100 = 37.5%.')
    ],
    'm8-cq-2': [
      Q('Marked price ₹840, discount 10%. Sale price is:', ['₹756', '₹830', '₹744', '₹760'], 0, 'Discount = 10% of 840 = 84', '840 − 84 = 756.'),
      Q('A shopkeeper buys at ₹500 and sells at ₹575. Profit % is:', ['15%', '7.5%', '13%', '75%'], 0, 'Profit ÷ CP × 100', '75/500 × 100 = 15%.'),
      Q('Simple interest on ₹2000 at 5% p.a. for 2 years:', ['₹100', '₹200', '₹150', '₹250'], 1, 'SI = P × R × T / 100', '2000 × 5 × 2 / 100 = 200.'),
      Q('If GST of 18% is added to ₹1000, the bill is:', ['₹1018', '₹1180', '₹1800', '₹1108'], 1, '18% of 1000 = 180', '1000 + 180 = 1180.')
    ],
    'm8-ex-1': [
      Q('2⁻³ = ?', ['−8', '1/8', '−1/8', '8'], 1, 'a⁻ⁿ = 1/aⁿ', '1/2³ = 1/8.'),
      Q('(3⁻¹ + 4⁻¹)⁻¹ = ?', ['12/7', '7/12', '7', '1/7'], 0, '1/3 + 1/4 = 7/12', 'Reciprocal of 7/12 is 12/7.'),
      Q('5⁻⁴ × 5² = ?', ['5⁻²', '5⁻⁸', '5⁶', '25'], 0, 'Add powers with the same base.', '−4 + 2 = −2.'),
      Q('Express 0.00035 in standard form.', ['3.5 × 10⁻⁴', '35 × 10⁻⁵', '3.5 × 10⁴', '0.35 × 10⁻³'], 0, 'Move the decimal 4 places right.', '0.00035 = 3.5 × 10⁻⁴.')
    ],
    'm8-q-1': [
      Q('Sum of interior angles of a pentagon:', ['360°', '540°', '720°', '450°'], 1, '(n − 2) × 180°', '3 × 180 = 540°.'),
      Q('Each exterior angle of a regular hexagon:', ['60°', '45°', '72°', '120°'], 0, 'Sum of exterior angles = 360°', '360 / 6 = 60°.'),
      Q('A regular polygon has each exterior angle 45°. Number of sides:', ['6', '8', '10', '12'], 1, 'n = 360 / exterior angle', '360/45 = 8.')
    ],
    'm8-q-2': [
      Q('Opposite angles of a parallelogram are:', ['Supplementary', 'Equal', 'Complementary', 'Right angles'], 1, 'Think about symmetry.', 'Opposite angles of a parallelogram are equal.'),
      Q('Diagonals of a rhombus bisect each other at:', ['45°', '60°', '90°', '120°'], 2, 'They are perpendicular bisectors.', 'They meet at right angles.'),
      Q('Adjacent angles of a parallelogram add up to:', ['90°', '180°', '360°', '270°'], 1, 'They are co-interior angles.', 'Co-interior angles are supplementary.')
    ],
    's8-cell-1': [
      Q('Which organelle is known as the powerhouse of the cell?', ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'], 1, 'It releases energy from food.', 'Mitochondria carry out cellular respiration to release energy (ATP).'),
      Q('The control centre of the cell is the:', ['Cytoplasm', 'Cell membrane', 'Nucleus', 'Vacuole'], 2, 'It contains chromosomes.', 'The nucleus controls all activities of the cell.'),
      Q('Which structure controls entry and exit of substances?', ['Cell wall', 'Cell membrane', 'Chloroplast', 'Nucleolus'], 1, 'It is selectively permeable.', 'The cell membrane allows selected substances to pass.'),
      Q('Who first observed cells in a thin slice of cork?', ['Robert Brown', 'Robert Hooke', 'Leeuwenhoek', 'Schleiden'], 1, 'In 1665…', 'Robert Hooke observed cork cells in 1665.'),
      Q('Genes are located on:', ['Ribosomes', 'Chromosomes', 'Plastids', 'Vacuoles'], 1, 'They are thread-like structures in the nucleus.', 'Genes are units of inheritance found on chromosomes.'),
      Q('The jelly-like substance between nucleus and membrane is:', ['Protoplasm', 'Cytoplasm', 'Nucleoplasm', 'Chlorophyll'], 1, 'Organelles float in it.', 'Cytoplasm contains the cell organelles.')
    ],
    's8-cell-2': [
      Q('Which is found ONLY in plant cells?', ['Nucleus', 'Cell membrane', 'Cell wall', 'Mitochondria'], 2, 'It gives rigidity to plants.', 'Plant cells have a cellulose cell wall; animal cells do not.'),
      Q('Chloroplasts contain the green pigment:', ['Haemoglobin', 'Chlorophyll', 'Melanin', 'Carotene'], 1, 'Needed for photosynthesis.', 'Chlorophyll traps sunlight for photosynthesis.'),
      Q('Plant cells usually have:', ['Many small vacuoles', 'One large central vacuole', 'No vacuoles', 'Only contractile vacuoles'], 1, 'It stores cell sap.', 'Plant cells have a large central vacuole.'),
      Q('Which organism is a single-celled animal?', ['Amoeba', 'Hydra', 'Spirogyra', 'Moss'], 0, 'It changes shape using pseudopodia.', 'Amoeba is a unicellular organism.'),
      Q('Cells without a well-organised nucleus are called:', ['Eukaryotic', 'Prokaryotic', 'Multicellular', 'Somatic'], 1, 'Bacteria are an example.', 'Prokaryotes lack a nuclear membrane.')
    ],
    's8-fp-1': [
      Q('Which of these is a non-contact force?', ['Muscular force', 'Friction', 'Magnetic force', 'Push of a door'], 2, 'It acts from a distance.', 'Magnetic, electrostatic and gravitational forces act without contact.'),
      Q('A force can change the ____ of an object.', ['Shape only', 'Speed only', 'Direction only', 'Shape, speed and direction'], 3, 'Think of kicking a football.', 'Force can change speed, direction and shape.'),
      Q('The SI unit of force is:', ['Pascal', 'Newton', 'Joule', 'Watt'], 1, 'Named after a famous physicist.', 'Force is measured in newtons (N).'),
      Q('A comb rubbed in dry hair attracts paper bits due to:', ['Magnetic force', 'Electrostatic force', 'Gravity', 'Friction'], 1, 'Charges are produced on rubbing.', 'Rubbing charges the comb, producing electrostatic force.')
    ],
    's8-fp-2': [
      Q('Pressure = ?', ['Force × Area', 'Force / Area', 'Area / Force', 'Force + Area'], 1, 'Force per unit area.', 'P = F / A, measured in pascal (Pa).'),
      Q('A force of 100 N acts on 2 m². The pressure is:', ['200 Pa', '50 Pa', '102 Pa', '98 Pa'], 1, 'Divide force by area.', '100 / 2 = 50 Pa.'),
      Q('Why do school bags have wide straps?', ['To look good', 'To increase pressure', 'To reduce pressure on shoulders', 'To increase weight'], 2, 'Larger area → ?', 'Wider straps spread the force over more area, reducing pressure.'),
      Q('Liquid pressure ____ with depth.', ['decreases', 'increases', 'stays same', 'becomes zero'], 1, 'Think of a dam wall.', 'Dams are thicker at the bottom because pressure increases with depth.')
    ],
    's8-snd-1': [
      Q('Pitch of a sound depends on its:', ['Amplitude', 'Frequency', 'Speed', 'Loudness'], 1, 'Vibrations per second…', 'Higher frequency gives higher pitch.'),
      Q('Sound cannot travel through:', ['Water', 'Steel', 'Air', 'Vacuum'], 3, 'Sound needs a medium.', 'Sound is a mechanical wave and needs a medium.'),
      Q('The audible range of humans is:', ['2 Hz – 2,000 Hz', '20 Hz – 20,000 Hz', '200 Hz – 200,000 Hz', '0 – 20 Hz'], 1, 'Above it is ultrasound.', 'Humans hear 20 Hz to 20 kHz.')
    ],
    'e8-bc-1': [
      Q('In "The Best Christmas Present in the World", the narrator finds the letter in a:', ['Roll-top desk', 'Chest of drawers', 'Bookshelf', 'Wooden box'], 0, 'He bought it at a junk shop.', 'He found the letter in a secret drawer of a roll-top desk.'),
      Q('The word "spruced up" most nearly means:', ['Damaged', 'Tidied and smartened', 'Painted green', 'Sold off'], 1, 'Think of getting ready for a guest.', 'To spruce up means to make neat and smart.'),
      Q('Jim\'s letter was written to his wife:', ['Connie', 'Mary', 'Lucy', 'Rose'], 0, 'Connie Macpherson.', 'The letter was addressed to Connie.')
    ],
    'e8-gr-1': [
      Q('She ____ to school every day.', ['go', 'goes', 'going', 'gone'], 1, 'Singular subject in simple present.', '"She goes" – third person singular takes -es.'),
      Q('By the time we arrived, the film ____.', ['started', 'has started', 'had started', 'starts'], 2, 'An action completed before another past action.', 'Past perfect: had started.'),
      Q('I ____ my homework yesterday.', ['finish', 'finished', 'have finished', 'finishing'], 1, '"Yesterday" signals past time.', 'Simple past: finished.'),
      Q('They ____ football when it began to rain.', ['play', 'were playing', 'are playing', 'played'], 1, 'An ongoing action interrupted.', 'Past continuous: were playing.')
    ],
    'm4-mul-1': [
      Q('🍎 23 × 4 = ?', ['82', '92', '96', '86'], 1, '20 × 4 = 80 and 3 × 4 = 12', '80 + 12 = 92.'),
      Q('🚗 A car has 4 wheels. How many wheels do 15 cars have?', ['60', '45', '19', '54'], 0, 'Multiply 15 by 4.', '15 × 4 = 60 wheels.'),
      Q('🍬 36 × 3 = ?', ['98', '108', '118', '106'], 1, '30 × 3 = 90 and 6 × 3 = 18', '90 + 18 = 108.'),
      Q('🐝 A bee visits 12 flowers each minute. How many in 5 minutes?', ['50', '60', '17', '65'], 1, '12 × 5', '12 × 5 = 60 flowers.'),
      Q('⭐ 45 × 2 = ?', ['80', '90', '95', '85'], 1, 'Double 45.', '45 + 45 = 90.')
    ],
    'm4-div-1': [
      Q('🍪 20 cookies shared equally by 4 friends. Each gets:', ['4', '5', '6', '16'], 1, '20 ÷ 4', 'Each friend gets 5 cookies.'),
      Q('🎈 18 balloons in 3 equal bunches. Each bunch has:', ['5', '6', '15', '9'], 1, '18 ÷ 3', '6 balloons in each bunch.'),
      Q('🖍️ 24 crayons in boxes of 6. How many boxes?', ['3', '4', '18', '6'], 1, '24 ÷ 6', '4 boxes.')
    ],
    'm4-fr-1': [
      Q('🍕 A pizza is cut into 4 equal parts. One part is:', ['a half', 'a quarter', 'a third', 'the whole'], 1, '4 equal parts…', 'One of four equal parts is a quarter (1/4).'),
      Q('🍫 Two quarters make:', ['one whole', 'a half', 'three quarters', 'a third'], 1, '1/4 + 1/4', '2/4 = 1/2, a half.'),
      Q('🕒 Half an hour is how many minutes?', ['15', '30', '45', '60'], 1, 'One hour = 60 minutes.', 'Half of 60 is 30.'),
      Q('🍎 Half of 10 apples is:', ['2', '5', '10', '20'], 1, 'Share into 2 equal groups.', '10 ÷ 2 = 5.')
    ],
    'evs4-bee-1': [
      Q('🐝 Honeybees live in a:', ['Nest', 'Hive', 'Burrow', 'Den'], 1, 'Beekeepers keep these boxes.', 'Bees live in a hive made of wax.'),
      Q('🌸 Bees collect ____ from flowers.', ['Water', 'Nectar', 'Leaves', 'Seeds'], 1, 'It is sweet!', 'Bees collect nectar and turn it into honey.'),
      Q('👑 The largest bee in the hive is the:', ['Worker bee', 'Queen bee', 'Drone', 'Baby bee'], 1, 'She lays the eggs.', 'The queen bee lays eggs.'),
      Q('🍯 Honey is stored in cells shaped like a:', ['Circle', 'Square', 'Hexagon', 'Triangle'], 2, 'Six sides!', 'Honeycomb cells are hexagons.')
    ],
    'e4-ns-1': [
      Q('Which word rhymes with "nose"?', ['Rose', 'Nail', 'Nest', 'Nine'], 0, 'Same ending sound.', 'Nose – rose.'),
      Q('Which word rhymes with "face"?', ['Fish', 'Place', 'Fan', 'Fast'], 1, '-ace', 'Face – place.'),
      Q('In the poem, the nose looks like a:', ['Sail', 'Pyramid', 'Ball', 'Leaf'], 0, 'Like a boat\'s sail!', 'The poet says the nose looks like a sail.')
    ]
  };

  // Generic pools used by auto-generated skills
  const POOLS = {
    science: [
      Q('Which gas do plants take in for photosynthesis?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], 2, 'Animals breathe it out.', 'Plants use CO₂, water and sunlight to make food.'),
      Q('Which is a renewable source of energy?', ['Coal', 'Petroleum', 'Solar', 'Natural gas'], 2, 'It will never run out.', 'Solar energy is renewable.'),
      Q('The boiling point of water at sea level is:', ['90 °C', '100 °C', '110 °C', '0 °C'], 1, 'Standard atmospheric pressure.', 'Water boils at 100 °C at 1 atm.'),
      Q('Which instrument measures temperature?', ['Barometer', 'Thermometer', 'Hygrometer', 'Ammeter'], 1, 'Thermo = heat.', 'A thermometer measures temperature.'),
      Q('Light travels fastest in:', ['Water', 'Glass', 'Vacuum', 'Air'], 2, 'No particles in the way.', 'Light travels at 3 × 10⁸ m/s in vacuum.'),
      Q('Which vitamin is produced in the skin with sunlight?', ['A', 'B', 'C', 'D'], 3, 'The sunshine vitamin.', 'Vitamin D is synthesised in the skin.'),
      Q('The process of changing liquid into vapour is:', ['Condensation', 'Evaporation', 'Melting', 'Freezing'], 1, 'Puddles disappear on a sunny day.', 'Evaporation turns liquid into gas.'),
      Q('Which of these is a good conductor of electricity?', ['Rubber', 'Wood', 'Copper', 'Plastic'], 2, 'Used in wires.', 'Copper is an excellent conductor.')
    ],
    english: [
      Q('Choose the synonym of "brave":', ['Cowardly', 'Courageous', 'Shy', 'Weak'], 1, 'Someone who is not afraid.', 'Courageous means brave.'),
      Q('Choose the antonym of "ancient":', ['Old', 'Modern', 'Historic', 'Aged'], 1, 'Opposite of very old.', 'Modern is the opposite of ancient.'),
      Q('Identify the noun: "The dog barked loudly."', ['The', 'dog', 'barked', 'loudly'], 1, 'A naming word.', '"Dog" names an animal.'),
      Q('Which sentence is correct?', ['He don\'t like tea.', 'He doesn\'t like tea.', 'He not like tea.', 'He doesn\'t likes tea.'], 1, 'Third person singular uses "does".', '"He doesn\'t like tea." is correct.'),
      Q('Choose the correct article: "___ apple a day keeps the doctor away."', ['A', 'An', 'The', 'No article'], 1, 'Apple begins with a vowel sound.', 'Use "an" before vowel sounds.'),
      Q('The plural of "child" is:', ['Childs', 'Childes', 'Children', 'Childrens'], 2, 'It is irregular.', 'Child → children.'),
      Q('Identify the adjective: "She wore a beautiful dress."', ['She', 'wore', 'beautiful', 'dress'], 2, 'It describes the dress.', '"Beautiful" describes the noun.')
    ],
    sst: [
      Q('The Indian Constitution came into force on:', ['15 Aug 1947', '26 Jan 1950', '26 Nov 1949', '2 Oct 1950'], 1, 'Republic Day.', 'It came into effect on 26 January 1950.'),
      Q('Which is the longest river in India?', ['Yamuna', 'Godavari', 'Ganga', 'Narmada'], 2, 'It flows from Gangotri.', 'The Ganga is about 2,525 km long.'),
      Q('The Battle of Plassey was fought in:', ['1757', '1857', '1764', '1947'], 0, 'Robert Clive vs Siraj-ud-Daulah.', 'Plassey was fought in 1757.'),
      Q('Black soil is ideal for growing:', ['Rice', 'Cotton', 'Tea', 'Wheat'], 1, 'Also called regur soil.', 'Black soil retains moisture – ideal for cotton.'),
      Q('Which line divides India almost into two halves?', ['Equator', 'Tropic of Cancer', 'Prime Meridian', 'Arctic Circle'], 1, '23.5° N', 'The Tropic of Cancer passes through India.'),
      Q('Who is known as the Father of the Indian Constitution?', ['Mahatma Gandhi', 'Jawaharlal Nehru', 'Dr. B. R. Ambedkar', 'Sardar Patel'], 2, 'Chairman of the Drafting Committee.', 'Dr. B. R. Ambedkar chaired the Drafting Committee.')
    ],
    evs: [
      Q('🐄 Which animal gives us milk?', ['Cow', 'Lion', 'Snake', 'Parrot'], 0, 'It says "moo"!', 'Cows give us milk.'),
      Q('🌱 What do plants need to grow?', ['Only sand', 'Water and sunlight', 'Toys', 'Darkness'], 1, 'Think about watering your plant.', 'Plants need water, air and sunlight.'),
      Q('🚂 Which of these runs on tracks?', ['Bus', 'Train', 'Boat', 'Aeroplane'], 1, 'Choo choo!', 'Trains run on railway tracks.'),
      Q('🦉 Which bird can see well at night?', ['Crow', 'Owl', 'Sparrow', 'Pigeon'], 1, 'It says "hoot"!', 'Owls have excellent night vision.'),
      Q('💧 We should ____ water.', ['waste', 'save', 'throw', 'colour'], 1, 'Every drop counts!', 'We must save water.'),
      Q('🍎 Which is a fruit?', ['Carrot', 'Potato', 'Mango', 'Onion'], 2, 'The king of fruits!', 'Mango is a fruit.')
    ],
    cs: [
      Q('Which device is used to point and click?', ['Keyboard', 'Mouse', 'Monitor', 'Speaker'], 1, 'It has buttons and a scroll wheel.', 'A mouse is a pointing device.'),
      Q('The "brain" of the computer is the:', ['Monitor', 'CPU', 'Mouse', 'Printer'], 1, 'Central Processing Unit.', 'The CPU processes instructions.'),
      Q('Which is an output device?', ['Scanner', 'Keyboard', 'Printer', 'Microphone'], 2, 'It gives us results on paper.', 'A printer produces output.'),
      Q('In Python, which keyword starts a loop?', ['if', 'for', 'def', 'print'], 1, 'for i in range(…)', '"for" and "while" create loops.'),
      Q('HTML stands for:', ['Hyper Text Markup Language', 'High Tech Modern Language', 'Home Tool Markup Language', 'Hyperlink Text Mode Language'], 0, 'Used to build web pages.', 'HTML = Hyper Text Markup Language.'),
      Q('A strong password should have:', ['Your name', 'Only numbers', 'Letters, numbers and symbols', '123456'], 2, 'Make it hard to guess.', 'Mix letters, numbers and symbols.')
    ],
    physics: [
      Q('SI unit of work is:', ['Newton', 'Joule', 'Watt', 'Pascal'], 1, 'Force × displacement.', 'Work is measured in joules.'),
      Q('Acceleration due to gravity on Earth is about:', ['9.8 m/s²', '1.6 m/s²', '98 m/s²', '3.7 m/s²'], 0, 'g', 'g ≈ 9.8 m/s².'),
      Q('Ohm\'s law states V = ?', ['I/R', 'IR', 'R/I', 'I²R'], 1, 'Voltage, current, resistance.', 'V = IR.'),
      Q('The dimensional formula of force is:', ['[MLT⁻²]', '[ML²T⁻²]', '[MLT⁻¹]', '[M⁰LT⁻²]'], 0, 'F = ma', 'Mass × acceleration = [M][LT⁻²].'),
      Q('A body in uniform circular motion has:', ['Constant velocity', 'Constant speed', 'Zero acceleration', 'No force'], 1, 'Direction keeps changing.', 'Speed is constant; velocity changes direction.')
    ],
    chemistry: [
      Q('Avogadro\'s number is approximately:', ['6.022 × 10²³', '3 × 10⁸', '1.6 × 10⁻¹⁹', '9.1 × 10⁻³¹'], 0, 'Particles in one mole.', 'Nₐ = 6.022 × 10²³ mol⁻¹.'),
      Q('pH of pure water at 25 °C is:', ['0', '7', '14', '1'], 1, 'Neutral.', 'Pure water has pH 7.'),
      Q('Which bond is formed by sharing electrons?', ['Ionic', 'Covalent', 'Metallic', 'Hydrogen'], 1, 'Sharing, not transfer.', 'Covalent bonds share electron pairs.'),
      Q('The most electronegative element is:', ['Oxygen', 'Chlorine', 'Fluorine', 'Nitrogen'], 2, 'Top right of the periodic table.', 'Fluorine has the highest electronegativity.'),
      Q('Hybridisation of carbon in methane is:', ['sp', 'sp²', 'sp³', 'dsp²'], 2, 'Tetrahedral, 109.5°', 'CH₄ is sp³ hybridised.')
    ],
    biology: [
      Q('DNA is found mainly in the:', ['Ribosome', 'Nucleus', 'Cell wall', 'Vacuole'], 1, 'Control centre.', 'DNA is packaged into chromosomes in the nucleus.'),
      Q('The site of photosynthesis is the:', ['Mitochondrion', 'Chloroplast', 'Nucleus', 'Lysosome'], 1, 'Contains chlorophyll.', 'Chloroplasts carry out photosynthesis.'),
      Q('Which blood cells fight infection?', ['RBCs', 'WBCs', 'Platelets', 'Plasma'], 1, 'Leucocytes.', 'White blood cells defend against pathogens.'),
      Q('Mendel worked with:', ['Fruit flies', 'Garden peas', 'Maize', 'Bacteria'], 1, 'Pisum sativum.', 'Mendel studied garden pea plants.'),
      Q('The functional unit of the kidney is the:', ['Neuron', 'Nephron', 'Alveolus', 'Villus'], 1, 'Filters blood.', 'Nephrons filter blood to form urine.')
    ]
  };
  POOLS.history = POOLS.sst; POOLS.geography = POOLS.sst;

  // Procedural maths generator (used for generic maths skills)
  function mathQuestion(gradeNum, r) {
    const R = (a, b) => Math.floor(a + r() * (b - a + 1));
    let q, ans, hint, explain, steps;
    if (gradeNum <= 0) {
      const a = R(1, 5), b = R(1, 4); const icons = ['🍎', '⭐', '🐤', '🎈'][R(0, 3)];
      q = `Count: ${icons.repeat(a)} + ${icons.repeat(b)} = ?`; ans = a + b; hint = 'Count all the pictures one by one.'; explain = `${a} + ${b} = ${ans}`; steps = [`Count the first group: ${a}`, `Count on ${b} more`, `Altogether: ${ans}`];
    } else if (gradeNum <= 2) {
      const a = R(5, 40), b = R(1, 30); const add = r() < 0.6;
      q = add ? `${a} + ${b} = ?` : `${a + b} − ${b} = ?`; ans = add ? a + b : a; hint = add ? 'Add the ones first, then the tens.' : 'Take away the smaller number.'; explain = q.replace('?', ans); steps = add ? [`Add the ones: ${a % 10} + ${b % 10}`, `Add the tens: ${a - a % 10} + ${b - b % 10}`, `Total = ${ans}`] : [`Start with ${a + b}`, `Take away ${b}`, `${a + b} − ${b} = ${a}`];
    } else if (gradeNum <= 5) {
      const a = R(11, 49), b = R(2, 9);
      if (r() < 0.6) { q = `${a} × ${b} = ?`; ans = a * b; hint = `Split ${a} into tens and ones.`; explain = `${a} × ${b} = ${ans}`; steps = [`Split ${a} = ${a - a % 10} + ${a % 10}`, `${a - a % 10} × ${b} = ${(a - a % 10) * b} and ${a % 10} × ${b} = ${(a % 10) * b}`, `Add: ${(a - a % 10) * b} + ${(a % 10) * b} = ${ans}`]; }
      else { q = `${a * b} ÷ ${b} = ?`; ans = a; hint = `How many groups of ${b} make ${a * b}?`; explain = `${a * b} ÷ ${b} = ${a}`; steps = [`Think: ${b} × ? = ${a * b}`, `${b} × ${a} = ${a * b}`, `So ${a * b} ÷ ${b} = ${a}`]; }
    } else if (gradeNum <= 8) {
      const x = R(-6, 12), a = R(2, 7), b = R(-10, 15);
      q = `Solve for x: ${a}x ${b >= 0 ? '+ ' + b : '− ' + (-b)} = ${a * x + b}`; ans = x; hint = 'Move the constant to the right, then divide by the coefficient.'; explain = `${a}x = ${a * x}, so x = ${x}.`; steps = [`${b >= 0 ? "Subtract " + b + " from" : "Add " + (-b) + " to"} both sides to isolate the x term`, `Simplify: ${a}x = ${a * x}`, `Divide both sides by ${a}: x = ${x}`];
    } else {
      const a = R(1, 6), b = R(1, 6);
      q = `If f(x) = ${a}x² + ${b}x, find f(2).`; ans = 4 * a + 2 * b; hint = 'Substitute x = 2.'; explain = `${a}(4) + ${b}(2) = ${ans}.`; steps = [`Replace x with 2: ${a}(2)² + ${b}(2)`, `(2)² = 4, so ${a} × 4 = ${4 * a}`, `${4 * a} + ${2 * b} = ${ans}`];
    }
    const opts = new Set([ans]);
    while (opts.size < 4) opts.add(ans + R(-6, 6) || ans + 7);
    const options = [...opts].sort(() => r() - 0.5).map(String);
    return { type: gradeNum > 0 && r() < 0.5 ? 'num' : 'mcq', q, options, answer: options.indexOf(String(ans)), value: ans, hint, explain, steps };
  }

  function questionsFor(skill, count) {
    count = count || 8;
    const r = DB.seeded(Date.now() % 100000);
    if (QSETS[skill.id]) return QSETS[skill.id].slice().sort(() => r() - 0.5);
    if (skill.subject === 'math') { const g = DB.gradeById[skill.grade].num; return Array.from({ length: count }, () => mathQuestion(g, r)); }
    const pool = POOLS[skill.subject] || POOLS.science;
    return pool.slice().sort(() => r() - 0.5).slice(0, Math.min(count, pool.length));
  }

  /* ---------------- Question bank (teacher) ---------------- */
  const questionBank = [];
  let qn = 1;
  Object.entries(QSETS).forEach(([sid, list]) => {
    list.forEach((x, i) => {
      const sub = sid.startsWith('m') ? 'math' : sid.startsWith('s') ? 'science' : sid.startsWith('evs') ? 'evs' : 'english';
      const grade = /4/.test(sid.split('-')[0]) ? 'IV' : 'VIII';
      questionBank.push({ id: 'QB' + String(qn++).padStart(3, '0'), skill: sid, subject: sub, grade, type: 'MCQ', difficulty: ['Easy', 'Medium', 'Hard'][(i + sid.length) % 3], bloom: ['Remember', 'Understand', 'Apply', 'Analyse'][(i * 3 + sid.length) % 4], ...x, author: sub === 'math' ? 'T01' : sub === 'science' ? 'T02' : sub === 'evs' ? 'T06' : 'T03', uses: (i * 7 + sid.length * 3) % 23 });
    });
  });
  [['Rational numbers are closed under addition.', 'math', 'True'], ['Sound travels faster in air than in steel.', 'science', 'False'], ['All prokaryotes are unicellular.', 'science', 'True'], ['The additive inverse of a negative rational number is negative.', 'math', 'False']].forEach(([t, s, a]) => {
    questionBank.push({ id: 'QB' + String(qn++).padStart(3, '0'), skill: null, subject: s, grade: 'VIII', type: 'True / False', difficulty: 'Easy', bloom: 'Remember', q: t, options: ['True', 'False'], answer: a === 'True' ? 0 : 1, hint: '', explain: '', author: s === 'math' ? 'T01' : 'T02', uses: 4 });
  });
  [['Explain why the cell is called the structural and functional unit of life.', 'science'], ['Solve and verify: 3(x − 2) = 2(x + 3)', 'math'], ['Write a short note on the role of friction in daily life.', 'science']].forEach(([t, s]) => {
    questionBank.push({ id: 'QB' + String(qn++).padStart(3, '0'), skill: null, subject: s, grade: 'VIII', type: 'Short Answer', difficulty: 'Medium', bloom: 'Understand', q: t, options: [], answer: null, hint: '', explain: '', author: s === 'math' ? 'T01' : 'T02', uses: 2 });
  });

  /* ---------------- Digital textbooks ---------------- */
  const textbooks = [
    { id: 'tb-s8', title: 'Science', series: 'NCERT Textbook', grade: 'VIII', subject: 'science', color1: '#0D9488', color2: '#14B8A6', chapters: CH['VIII|science'], rich: true },
    { id: 'tb-m8', title: 'Mathematics', series: 'NCERT Textbook', grade: 'VIII', subject: 'math', color1: '#4F46E5', color2: '#6366F1', chapters: CH['VIII|math'], rich: true },
    { id: 'tb-e8', title: 'Honeydew', series: 'English Reader', grade: 'VIII', subject: 'english', color1: '#DB2777', color2: '#F472B6', chapters: CH['VIII|english'] },
    { id: 'tb-ss8', title: 'Our Pasts – III', series: 'History', grade: 'VIII', subject: 'sst', color1: '#B45309', color2: '#F59E0B', chapters: ['How, When and Where', 'From Trade to Territory', 'Ruling the Countryside', 'Tribals, Dikus and the Vision of a Golden Age', 'When People Rebel'] },
    { id: 'tb-cs8', title: 'Computer Science', series: 'Digital Skills', grade: 'VIII', subject: 'cs', color1: '#7C3AED', color2: '#A78BFA', chapters: CH['VIII|cs'] },
    { id: 'tb-evs4', title: 'Looking Around', series: 'EVS Textbook', grade: 'IV', subject: 'evs', color1: '#65A30D', color2: '#A3E635', chapters: CH['IV|evs'], rich: true },
    { id: 'tb-m4', title: 'Math-Magic', series: 'Mathematics', grade: 'IV', subject: 'math', color1: '#4F46E5', color2: '#818CF8', chapters: CH['IV|math'] },
    { id: 'tb-e4', title: 'Marigold', series: 'English Reader', grade: 'IV', subject: 'english', color1: '#DB2777', color2: '#F9A8D4', chapters: CH['IV|english'] },
    { id: 'tb-s10', title: 'Science', series: 'NCERT Textbook', grade: 'X', subject: 'science', color1: '#0D9488', color2: '#2DD4BF', chapters: CH['X|science'] },
    { id: 'tb-m10', title: 'Mathematics', series: 'NCERT Textbook', grade: 'X', subject: 'math', color1: '#4338CA', color2: '#6366F1', chapters: CH['X|math'] },
    { id: 'tb-p11', title: 'Physics Part I', series: 'NCERT Textbook', grade: 'XI', subject: 'physics', color1: '#0284C7', color2: '#38BDF8', chapters: CH['XI|physics'].slice(0, 7) },
    { id: 'tb-b12', title: 'Biology', series: 'NCERT Textbook', grade: 'XII', subject: 'biology', color1: '#16A34A', color2: '#4ADE80', chapters: CH['XII|biology'] }
  ];

  // Rich chapter pages: [{heading, body(html), figure(key), callout}]
  const BOOKPAGES = {
    'tb-s8|Cell — Structure and Functions': [
      { heading: '8.1 Discovery of the Cell', body: '<p>In 1665, <b>Robert Hooke</b> observed slices of cork under a simple magnifying device. He noticed that the cork resembled the structure of a honeycomb consisting of many little compartments. These small boxes are called <b>cells</b>. <i>Cell</i> is a Latin word for "a little room".</p><p>This may appear to be a very small and insignificant incident, but it is very important in the history of science. This was the first time that someone had observed that living things appear to consist of separate units.</p>', figure: 'cork', callout: 'Did you know? The egg of an ostrich is the largest single cell, measuring about 170 mm × 130 mm.' },
      { heading: '8.2 The Cell', body: '<p>Bricks are assembled to make a building. Similarly, cells are assembled to make the body of every organism. Cells are the <b>basic structural units</b> of living organisms. Just as a building can have different shapes and sizes, organisms too show variety in the number, shape and size of their cells.</p><p>Organisms made of more than one cell are called <b>multicellular</b> (multi: many; cellular: cell). Organisms like <i>Amoeba</i> and <i>Paramecium</i> are made of a single cell and are called <b>unicellular</b>.</p>', figure: 'shapes', callout: 'Activity: Observe an onion peel under a microscope. Draw what you see.' },
      { heading: '8.3 Parts of the Cell', body: '<p>The basic components of a cell are the <b>cell membrane</b>, <b>cytoplasm</b> and <b>nucleus</b>. The cytoplasm and nucleus are enclosed within the cell membrane, also called the plasma membrane. The membrane separates cells from one another and from the surrounding medium. It is <b>porous</b> and allows the movement of substances in and out of the cell.</p><p>Plant cells, in addition to the cell membrane, have an outer thick layer called the <b>cell wall</b>. This additional layer gives protection and rigidity to plant cells.</p><p>The <b>nucleus</b> is an important component of the living cell. It is generally spherical and located in the centre of the cell. It contains thread-like structures called <b>chromosomes</b> that carry <b>genes</b> and help in the inheritance of characters from parents to offspring.</p>', figure: 'cell', callout: 'Explore the cell in 3D: Learning Centre → Interactive 3D Learning → Plant Cell.' },
      { heading: '8.4 Plant and Animal Cells', body: '<p>Plant and animal cells share many features but differ in some important ways:</p><table class="tb-table"><tr><th>Feature</th><th>Plant cell</th><th>Animal cell</th></tr><tr><td>Cell wall</td><td>Present</td><td>Absent</td></tr><tr><td>Plastids (chloroplasts)</td><td>Present</td><td>Absent</td></tr><tr><td>Vacuole</td><td>One large central vacuole</td><td>Small and temporary</td></tr><tr><td>Shape</td><td>Usually regular</td><td>Irregular</td></tr></table><p>The green coloured plastids containing chlorophyll are called <b>chloroplasts</b>. They provide green colour to the leaves and are essential for photosynthesis.</p>', figure: 'compare', callout: 'Keywords: cell membrane, cell wall, chloroplast, chromosome, cytoplasm, eukaryote, gene, nucleus, prokaryote, vacuole.' }
    ],
    'tb-s8|Force and Pressure': [
      { heading: '11.1 Force – A Push or a Pull', body: '<p>Actions like picking, opening, shutting, kicking, hitting, lifting, flicking, pushing and pulling are often used to describe certain tasks. Each of these actions usually results in some kind of change in the motion of an object. In science, a <b>push or a pull</b> on an object is called a <b>force</b>.</p><p>Forces arise due to an <b>interaction</b> between at least two objects.</p>', figure: 'push', callout: 'A force applied on an object may change its speed, direction of motion or shape.' },
      { heading: '11.2 Contact and Non-contact Forces', body: '<p><b>Muscular force</b> and <b>friction</b> act only when there is contact between objects — these are <b>contact forces</b>.</p><p><b>Magnetic force</b>, <b>electrostatic force</b> and the <b>force of gravity</b> act even without contact — they are <b>non-contact forces</b>.</p>', figure: 'magnet', callout: 'Try it: Rub a plastic comb in dry hair and bring it near small pieces of paper.' },
      { heading: '11.3 Pressure', body: '<p>The force acting on a unit area of a surface is called <b>pressure</b>:</p><div class="formula">Pressure = Force ÷ Area on which it acts</div><p>For the same force, the smaller the area, the larger the pressure. That is why porters place a round piece of cloth on their heads, and why knives have sharp edges.</p>', figure: 'pressure', callout: 'Liquids and gases also exert pressure on the walls of their containers.' }
    ],
    'tb-m8|Rational Numbers': [
      { heading: '1.1 Introduction', body: '<p>In Mathematics, we frequently come across simple equations to be solved. For example, x + 2 = 13 is solved when x = 11. But x + 18 = 5 needs negative numbers, and 2x = 3 needs fractions. Numbers of the form <b>p/q</b>, where p and q are integers and q ≠ 0, are called <b>rational numbers</b>.</p>', figure: 'numberline', callout: 'Every integer is a rational number because it can be written with denominator 1.' },
      { heading: '1.2 Properties of Rational Numbers', body: '<p><b>Closure:</b> Rational numbers are closed under addition, subtraction and multiplication — but not division, since division by 0 is not defined.</p><p><b>Commutativity:</b> a + b = b + a and a × b = b × a for rational numbers.</p><p><b>Associativity:</b> (a + b) + c = a + (b + c).</p><div class="formula">a × (b + c) = a × b + a × c &nbsp; (Distributivity)</div>', figure: 'props', callout: 'Practise: Skill M8.1.1 – Identify rational numbers and their properties.' },
      { heading: '1.3 Rational Numbers between Two Rational Numbers', body: '<p>Between any two rational numbers there are <b>infinitely many</b> rational numbers. One simple method is to find their mean: the mean of a and b, (a + b)/2, always lies between them.</p><p>For example, between 1/4 and 1/2 lies 3/8; between 1/4 and 3/8 lies 5/16, and so on.</p>', figure: 'numberline', callout: 'Practise: Skill M8.1.3 – Find rational numbers between two numbers.' }
    ],
    'tb-evs4|Anita and the Honeybees': [
      { heading: 'Anita\'s Story', body: '<p>Anita lives in a small village in Bihar. She loves her school and is always curious. One day she saw a man with a big box full of <b>honeybees</b>! He was a <b>beekeeper</b>. 🐝</p><p>Anita learnt how bees make honey from the <b>nectar</b> of flowers. She started keeping bees herself and is now called the "Honey Girl" of her village!</p>', figure: 'bee', callout: '🌟 Talk about it: Have you ever seen a beehive?' },
      { heading: 'Life in a Hive', body: '<p>A beehive is like a busy town. 🏠 There is one <b>queen bee</b> who lays eggs. Thousands of <b>worker bees</b> collect nectar, make honey and look after the hive. The <b>drones</b> help the queen.</p><p>Honey is stored in tiny six-sided rooms called <b>cells</b>. Together they make the <b>honeycomb</b>.</p>', figure: 'hive', callout: '🔶 Fun fact: A honeycomb cell has 6 sides – it is a hexagon!' }
    ]
  };

  /* ---------------- Reading & listening passages ---------------- */
  const passages = [
    { id: 'rd1', level: 'C', band: 'Primary', title: 'Milo the Little Kite', words: 110, grades: ['I', 'II', 'III', 'IV'], emoji: '🪁', text: 'Milo was a little red kite. He lived in a box under Rina\'s bed. Every day Milo dreamed of flying high in the sky. One windy morning, Rina took Milo to the park. She ran fast and let the string go. Whoosh! Milo rose up, up, up! He saw tall trees, a blue pond and tiny houses. A bird flew next to him and said hello. Milo was so happy. When the wind slowed down, Rina pulled him back gently. "Thank you for flying with me," she smiled. That night, Milo dreamed again, but now his dream was a happy memory.', questions: [Q('What colour was Milo?', ['Blue', 'Red', 'Green', 'Yellow'], 1, '', 'Milo was a little red kite.'), Q('Where did Milo live?', ['In a tree', 'In a box under the bed', 'In the park', 'In a cupboard'], 1, '', 'He lived in a box under Rina\'s bed.'), Q('Who said hello to Milo?', ['A cat', 'A bird', 'Rina', 'A dog'], 1, '', 'A bird flew next to him and said hello.'), Q('How did Milo feel when he flew?', ['Sad', 'Angry', 'Happy', 'Scared'], 2, '', 'Milo was so happy.')] },
    { id: 'rd2', level: 'H', band: 'Primary', title: 'The Clever Crow', words: 140, grades: ['III', 'IV', 'V'], emoji: '🐦', text: 'It was a hot summer afternoon. A thirsty crow flew from place to place looking for water. At last, he found a pot in a garden. But the water was at the very bottom, and his beak could not reach it. The crow did not give up. He looked around and saw some small pebbles lying nearby. He had a clever idea! One by one, he picked up the pebbles and dropped them into the pot. Slowly, the water rose higher and higher. Finally, it reached the top, and the crow drank happily. He flew away feeling proud. The crow had learnt that where there is a will, there is a way.', questions: [Q('Why was the crow looking for water?', ['He was hot', 'He was thirsty', 'He wanted to swim', 'He was lost'], 1, '', 'The crow was thirsty.'), Q('What did the crow drop into the pot?', ['Leaves', 'Sticks', 'Pebbles', 'Seeds'], 2, '', 'He dropped small pebbles.'), Q('What happened to the water?', ['It dried up', 'It rose higher', 'It spilled', 'It became cold'], 1, '', 'The water rose higher and higher.'), Q('What is the moral of the story?', ['Crows are black', 'Where there is a will, there is a way', 'Summer is hot', 'Never drink water'], 1, '', 'Determination helps us solve problems.')] },
    { id: 'rd3', level: 'P', band: 'Middle', title: 'The Secret Life of Mangroves', words: 210, grades: ['VI', 'VII', 'VIII'], emoji: '🌳', text: 'Along the coasts of India, where rivers meet the sea, grow remarkable forests called mangroves. The Sundarbans, shared by India and Bangladesh, is the largest mangrove forest in the world. Mangrove trees have adapted to survive in salty, muddy water that would kill most plants. Some species have special roots called pneumatophores that stick up out of the mud like snorkels, helping the trees breathe. Others filter salt through their roots or push it out through their leaves. Mangroves are not just survivors; they are protectors. Their tangled roots slow down waves and reduce the damage caused by cyclones and tsunamis. They also trap sediment, preventing coastal erosion. Beneath the water, the roots provide shelter for fish, crabs and shrimp, making mangroves important nurseries for marine life. The Sundarbans is also home to the famous Royal Bengal tiger, which has learnt to swim between the islands. Sadly, mangrove forests are disappearing because of coastal development and pollution. Protecting them is essential, not only for wildlife but also for the millions of people who live along the coast.', questions: [Q('What is the largest mangrove forest in the world?', ['Amazon', 'Sundarbans', 'Western Ghats', 'Andaman forests'], 1, '', 'The Sundarbans is the largest mangrove forest.'), Q('What is the function of pneumatophores?', ['Store food', 'Help the trees breathe', 'Attract insects', 'Produce seeds'], 1, '', 'They stick out of the mud like snorkels to help trees breathe.'), Q('How do mangroves protect the coast?', ['By making the water salty', 'By slowing waves and trapping sediment', 'By attracting tourists', 'By growing very tall'], 1, '', 'Roots slow waves and prevent erosion.'), Q('The word "nurseries" in the passage means:', ['Places where children are cared for', 'Places where young marine life grows safely', 'Plant shops', 'Hospitals'], 1, '', 'Mangrove roots shelter young fish and crabs.'), Q('Why are mangroves disappearing?', ['Too much rain', 'Coastal development and pollution', 'Tigers', 'Cold weather'], 1, '', 'Development and pollution destroy them.')] },
    { id: 'rd4', level: 'S', band: 'Middle', title: 'Kalpana Chawla: Reaching for the Stars', words: 190, grades: ['VII', 'VIII', 'IX'], emoji: '🚀', text: 'Kalpana Chawla was born in Karnal, Haryana, in 1962. As a young girl, she would lie on the roof of her house at night and gaze at the stars, wondering what lay beyond. She studied aeronautical engineering at Punjab Engineering College, at a time when very few women chose that field. Determined to follow her dream, she moved to the United States for higher studies and earned a doctorate in aerospace engineering. In 1997, she became the first woman of Indian origin to travel to space, aboard the Space Shuttle Columbia. During that mission, she travelled more than ten million kilometres, circling the Earth over two hundred times. Tragically, she lost her life in 2003 when Columbia broke apart while returning to Earth. Yet her legacy lives on. Schools, scholarships and even a satellite have been named after her. Kalpana Chawla showed the world that with hard work and courage, dreams can truly reach the stars.', questions: [Q('Where was Kalpana Chawla born?', ['Delhi', 'Karnal', 'Chandigarh', 'Mumbai'], 1, '', 'She was born in Karnal, Haryana.'), Q('What did she study in college?', ['Medicine', 'Aeronautical engineering', 'Law', 'Physics'], 1, '', 'She studied aeronautical engineering.'), Q('In which year did she first travel to space?', ['1992', '1997', '2003', '1985'], 1, '', 'Her first space mission was in 1997.'), Q('Which word best describes Kalpana Chawla?', ['Careless', 'Determined', 'Lazy', 'Fearful'], 1, '', 'She followed her dream with determination.')] },
    { id: 'rd5', level: 'W', band: 'Secondary', title: 'The Science of Sleep', words: 220, grades: ['IX', 'X', 'XI', 'XII'], emoji: '🌙', text: 'For a long time, sleep was considered a passive state in which the brain simply switched off. Modern neuroscience tells a very different story. During sleep, the brain cycles through distinct stages, including rapid eye movement, or REM, sleep, during which most vivid dreaming occurs. These cycles, each lasting roughly ninety minutes, repeat four to six times a night. Sleep plays a critical role in memory consolidation: information learnt during the day is replayed and transferred from short-term to long-term storage. Researchers have also discovered the glymphatic system, a network that flushes metabolic waste from the brain far more efficiently during sleep than during wakefulness. Teenagers face a particular challenge. Their circadian rhythm naturally shifts later during adolescence, making it harder to fall asleep early. Combined with early school timings and late-night screen use, many teenagers become chronically sleep-deprived, which affects attention, mood and academic performance. Experts recommend eight to ten hours of sleep for adolescents, a consistent bedtime, and avoiding screens for at least an hour before sleep.', questions: [Q('How long does one sleep cycle last approximately?', ['30 minutes', '60 minutes', '90 minutes', '3 hours'], 2, '', 'Each cycle lasts roughly ninety minutes.'), Q('What is the role of the glymphatic system?', ['Producing dreams', 'Flushing waste from the brain', 'Controlling breathing', 'Storing memory'], 1, '', 'It clears metabolic waste during sleep.'), Q('Why do teenagers find it hard to sleep early?', ['They eat late', 'Their circadian rhythm shifts later', 'They exercise too much', 'They are not tired'], 1, '', 'Adolescents\' body clocks shift later.'), Q('The word "consolidation" most nearly means:', ['Deletion', 'Strengthening and stabilising', 'Confusion', 'Duplication'], 1, '', 'Memories are strengthened during sleep.'), Q('How much sleep is recommended for adolescents?', ['5–6 hours', '6–7 hours', '8–10 hours', '12 hours'], 2, '', 'Experts recommend 8–10 hours.')] }
  ];

  /* ---------------- Placement tests ---------------- */
  const placement = {
    math: { title: 'Mathematics Placement Test', strands: ['Number System', 'Algebra', 'Geometry', 'Mensuration', 'Data Handling'], questions: [
      Q('Which is the smallest: 0.5, 2/5, 3/8, 0.45?', ['0.5', '2/5', '3/8', '0.45'], 2, '', '3/8 = 0.375 is the smallest.'), Q('LCM of 12 and 18 is:', ['36', '6', '72', '216'], 0, '', 'LCM(12, 18) = 36.'),
      Q('If 3x + 5 = 20, then x =', ['5', '15', '25/3', '4'], 0, '', '3x = 15 ⇒ x = 5.'), Q('Simplify: (a + b)² − (a − b)²', ['2ab', '4ab', 'a² + b²', '0'], 1, '', 'Expanding gives 4ab.'),
      Q('Sum of angles of a triangle:', ['90°', '180°', '270°', '360°'], 1, '', 'Angle sum property: 180°.'), Q('A quadrilateral with exactly one pair of parallel sides is a:', ['Rhombus', 'Trapezium', 'Kite', 'Rectangle'], 1, '', 'Trapezium.'),
      Q('Area of a rectangle 8 cm × 5 cm:', ['13 cm²', '26 cm²', '40 cm²', '80 cm²'], 2, '', '8 × 5 = 40 cm².'), Q('Volume of a cube of side 3 cm:', ['9 cm³', '27 cm³', '18 cm³', '81 cm³'], 1, '', '3³ = 27 cm³.'),
      Q('Mean of 4, 8, 6, 10, 12:', ['8', '7', '9', '10'], 0, '', '40 / 5 = 8.'), Q('Probability of getting a head on tossing a coin:', ['1', '0', '1/2', '1/4'], 2, '', 'Two equally likely outcomes.')
    ], strandOf: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], recommend: { 'Number System': 'm8-rn-3', 'Algebra': 'm8-le-1', 'Geometry': 'm8-q-1', 'Mensuration': 'm8-sq-2', 'Data Handling': 'm8-cq-1' } },
    science: { title: 'Science Placement Test', strands: ['Living World', 'Matter', 'Force & Motion', 'Energy'], questions: [
      Q('The basic unit of life is the:', ['Atom', 'Cell', 'Tissue', 'Organ'], 1, '', 'Cells are the basic unit of life.'), Q('Which organelle makes food in plants?', ['Nucleus', 'Chloroplast', 'Mitochondria', 'Vacuole'], 1, '', 'Chloroplasts perform photosynthesis.'),
      Q('Which is a chemical change?', ['Melting ice', 'Rusting of iron', 'Tearing paper', 'Boiling water'], 1, '', 'Rusting forms a new substance.'), Q('Which metal is liquid at room temperature?', ['Iron', 'Mercury', 'Copper', 'Sodium'], 1, '', 'Mercury.'),
      Q('Friction ____ sliding between two surfaces.', ['opposes', 'helps', 'doubles', 'ignores'], 0, '', 'Friction opposes relative motion.'), Q('SI unit of pressure:', ['Newton', 'Pascal', 'Joule', 'Watt'], 1, '', 'Pascal (N/m²).'),
      Q('Sound travels fastest in:', ['Air', 'Water', 'Steel', 'Vacuum'], 2, '', 'Solids transmit sound fastest.'), Q('Which is a renewable energy source?', ['Coal', 'Wind', 'Diesel', 'LPG'], 1, '', 'Wind is renewable.')
    ], strandOf: [0, 0, 1, 1, 2, 2, 3, 3], recommend: { 'Living World': 's8-cell-1', 'Matter': 's8-cell-2', 'Force & Motion': 's8-fp-2', 'Energy': 's8-snd-1' } },
    english: { title: 'English Placement Test', strands: ['Vocabulary', 'Grammar', 'Comprehension'], questions: [
      Q('Synonym of "enormous":', ['Tiny', 'Huge', 'Quick', 'Bright'], 1, '', 'Enormous = huge.'), Q('Antonym of "generous":', ['Kind', 'Selfish', 'Brave', 'Honest'], 1, '', 'Selfish is the opposite.'),
      Q('She ____ reading when I called.', ['is', 'was', 'were', 'be'], 1, '', 'Past continuous: was reading.'), Q('Choose the correct sentence:', ['Me and him went.', 'He and I went.', 'Him and I went.', 'He and me went.'], 1, '', '"He and I" are subject pronouns.'),
      Q('"The sun smiled down on us" is an example of:', ['Simile', 'Personification', 'Alliteration', 'Hyperbole'], 1, '', 'Giving human qualities to the sun.'), Q('The main idea of a paragraph is usually found in the:', ['Topic sentence', 'Last word', 'Title only', 'Footnote'], 0, '', 'The topic sentence states the main idea.')
    ], strandOf: [0, 0, 1, 1, 2, 2], recommend: { 'Vocabulary': 'e8-bc-1', 'Grammar': 'e8-gr-1', 'Comprehension': 'e8-bc-1' } }
  };

  Object.assign(DB, { DETAIL, CH, curriculum, allSkills, findSkill, QSETS, POOLS, mathQuestion, questionsFor, questionBank, textbooks, BOOKPAGES, passages, placement });
})();
