/* pediatric.js, PEDIATRIC ENT (subspecialty track)
 *
 * Deep dive on child-specific ENT anatomy and disease. Built on the same
 * Module Build Standard as Foundations: every card/case carries a UKMLA
 * scope tag (content/ukmla.js), an ACGME Milestone tag (content/frameworks.js,
 * primarily PC7 Pediatric Otolaryngology), and a named source. Content
 * written to US practice standards (AAP, AAO-HNSF); UK/US differences flagged.
 *
 * STATUS: DRAFT, pending JeffENT faculty review. See docs/MODULE-BUILD-STANDARD.md.
 */
window.JEFFENT.register({
  id: "pediatric-ent",
  track: "pediatric",
  trackName: "Pediatric ENT",
  trackAbbr: "PE",
  order: 5,
  title: "Pediatric ENT",
  subtitle: "Pediatric airway, ear disease, congenital anomalies, and red flags.",
  version: "0.4.0-draft",
  level: ["core", "sub-I"],
  status: "DRAFT, pending faculty review. v0.2.0: added a depth pass covering genuinely missing pediatric-specific topics, congenital aural atresia/microtia and congenital (vs acquired) cholesteatoma, pediatric OSA diagnostic AHI thresholds and the post-adenotonsillectomy residual-disease question (cross-referenced from the Sleep Surgery & OSA track), Pierre Robin sequence, vascular ring/tracheomalacia as biphasic-stridor mimics of laryngomalacia, and juvenile-onset recurrent respiratory papillomatosis as a stridor/hoarseness mimic of recurrent croup, grounded in AAP and AAO-HNSF guidance and standard pediatric otolaryngology teaching; written fresh from guidelines and standard teaching, not derived from any single textbook. v0.3.0: added 2 red-flag teaching cases identified by a coverage audit (pediatric airway foreign body, pediatric retropharyngeal abscess). v0.4.0: OpenEvidence-verified correction pass (user-reviewed, not faculty sign-off): added intracapsular-vs-total tonsillectomy and perioperative T&A blocks/cards; sharpened aom-treatment-card to the explicit AAP Red Book immediate-treatment/observation criteria and durations; added CMV testing-window and valganciclovir treatment detail to congenital-hl-causes-card; added propranolol dosing/PHACE screening to subglottic-hemangioma-card.",
  facultyReviewer: "",
  curriculumAnchors: [
    "UKMLA Content Map (GMC), scope anchor; owns Painful ear, Hearing loss, Stridor, Neck lump, Nasal obstruction, Snoring, Facial/periorbital swelling, all at pediatric-specific depth",
    "ACGME Otolaryngology-HNS Milestones 2.0, primarily PC7 Pediatric Otolaryngology",
    "AAP Clinical Practice Guidelines: Otitis Media, Tonsillectomy, Childhood Obstructive Sleep Apnea Syndrome; AAO-HNSF Clinical Practice Guidelines: Tympanostomy Tubes, Tonsillectomy in Children",
    "UK undergraduate Delphi (Lloyd 2014), student-scope depth cap"
  ],
  frameworkAlignment: {
    competenciesCovered: ["PC", "MK"],
    note: "Subspecialty depth at student scope (Delphi); goes deeper than Foundations on the same UKMLA items through a pediatric lens (airway anatomy, congenital anomalies, age-specific management thresholds) rather than introducing new ones."
  },

  /* ==================== ANATOMY TAB ==================== */
  anatomy: {
    notes: [
      {
        title: "The pediatric airway vs the adult airway",
        tagline: "Funnel-shaped · Cephalad larynx · Narrow/floppy airway",
        html: "<table class='tbl-wrap'><thead><tr><th>Feature</th><th>Child (infant/young child)</th><th>Adult</th><th>Why it matters for airway management</th></tr></thead><tbody><tr><td><strong>Overall shape</strong></td><td>Classically <strong>funnel/conical</strong>; in vivo imaging suggests more cylindrical</td><td>Cylindrical</td><td>Drives historical tube choice; see the narrowest-point row</td></tr><tr><td><strong>Narrowest point</strong></td><td>Debated: <strong>cricoid ring</strong> by older cadaver work, glottis/subglottis by in vivo imaging</td><td><strong>Glottis</strong> (rima glottidis)</td><td>Site most prone to edema and post-intubation injury; use a leak test or a carefully sized cuffed tube</td></tr><tr><td><strong>Larynx position</strong></td><td><strong>More cephalad</strong> (cords ~C3-4 in neonate)</td><td>Lower (~C5-6)</td><td>Larynx looks more anterior; a straight blade to lift the epiglottis helps</td></tr><tr><td><strong>Epiglottis</strong></td><td><strong>Omega-shaped</strong>, longer, stiffer/floppier, angled ~45&deg; off the pharyngeal wall</td><td>Flatter, firmer, more parallel</td><td>Harder to control on laryngoscopy; prone to prolapse and obstruction</td></tr><tr><td><strong>Tongue and tonsils</strong></td><td><strong>Relatively large</strong> for the airway</td><td>Proportionate</td><td>Easier airway obstruction and a more crowded laryngoscopy view</td></tr><tr><td><strong>Occiput</strong></td><td>Relatively large, <strong>flexes the neck</strong> when supine</td><td>Proportionate</td><td>A shoulder roll aligns the oral, pharyngeal, and laryngeal axes</td></tr></tbody></table><p><strong>Bottom line:</strong> a small amount of edema causes disproportionate obstruction in a child, and airway emergencies escalate faster.</p><figure class='note-fig'><img class='zoomable' src='assets/img/figures/pediatric_adult_airway.png' alt='Pediatric adult airway' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Explains why a child&#39;s funnel-shaped airway (narrowest at the subglottis, cephalad larynx, floppy omega-shaped epiglottis) makes small amounts of edema disproportionately obstructive compared to an adult&#39;s cylindrical airway.</figcaption></figure>"
      },
      {
        title: "Eustachian tube anatomy in children",
        tagline: "Short, horizontal tube · Childhood otitis media · Middle-ear drainage",
        html: "<figure class='note-fig'><img class='zoomable' src='assets/img/figures/eustachian_tube_child_adult.png' alt='Eustachian tube child adult' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Contrasts the child&#39;s shorter, more horizontal Eustachian tube with the adult&#39;s steeper tube to explain why otitis media is a childhood disease.</figcaption></figure><ul><li>A child's Eustachian tube is <strong>shorter, more horizontal, and less angled</strong> than an adult's.</li><li>It therefore drains the middle ear less efficiently and lets nasopharyngeal secretions and pathogens reflux more easily.</li><li>This is why otitis media is overwhelmingly a childhood disease, becoming far less common once the tube matures toward its adult angle.</li></ul>"
      },
      {
        title: "The branchial apparatus",
        tagline: "Arches · Clefts · Pouches",
        html: "<h4>The framework</h4><p>The branchial apparatus appears in weeks 4 to 7 as paired bulges on the side of the embryonic head that build the face and neck. Three terms carry everything:</p><ul><li><strong>Arches</strong>: the bulges. Each has a core of mesoderm (muscle) plus neural crest (cartilage and bone), and carries its own cartilage, muscle, artery, and cranial nerve.</li><li><strong>Clefts (grooves)</strong>: the external gaps, lined by ectoderm. Clefts are outside (<strong>C</strong>utaneous).</li><li><strong>Pouches</strong>: the internal gaps, lined by endoderm. Pouches are inside (<strong>P</strong>haryngeal).</li></ul><p>Six arches form, but arch 5 is absent or rudimentary, so you learn arches <strong>1, 2, 3, 4, and 6</strong>.</p><h4>Arch derivatives</h4><p>Each arch maps to one nerve, and the nerve of an arch supplies the muscles of that same arch.</p><table class='tbl-wrap'><thead><tr><th>Arch</th><th>Cranial nerve</th><th>Skeleton / cartilage</th><th>Key muscles</th></tr></thead><tbody><tr><td><strong>1</strong> (mandibular)</td><td><strong>CN V3</strong> (mastication)</td><td>Meckel's cartilage: malleus, incus, mandible</td><td>Muscles of mastication, mylohyoid, anterior digastric, tensor tympani, tensor veli palatini</td></tr><tr><td><strong>2</strong> (hyoid)</td><td><strong>CN VII</strong></td><td>Reichert's cartilage: stapes, styloid process, stylohyoid ligament, lesser cornu and upper hyoid</td><td>Muscles of facial expression, stapedius, stylohyoid, posterior digastric</td></tr><tr><td><strong>3</strong></td><td><strong>CN IX</strong></td><td>Greater cornu and lower body of hyoid</td><td>Stylopharyngeus</td></tr><tr><td><strong>4</strong></td><td><strong>CN X</strong> (superior laryngeal)</td><td>Thyroid cartilage</td><td>Pharyngeal constrictors, cricothyroid, levator veli palatini</td></tr><tr><td><strong>6</strong></td><td><strong>CN X</strong> (recurrent laryngeal)</td><td>Cricoid, arytenoid cartilages</td><td>Intrinsic laryngeal muscles (except cricothyroid)</td></tr></tbody></table><p><strong>Nerve cue:</strong> arches 1-2-3 give V-VII-IX, and arches 4 and 6 are both vagus. The cricothyroid (arch 4, superior laryngeal nerve) is the one intrinsic laryngeal muscle not supplied by the recurrent laryngeal nerve, which is why the RLN and the external branch of the SLN are the two nerves at risk in thyroid surgery.</p><p>Arteries: the left arch 4 artery becomes the aortic arch and the left arch 6 artery becomes the ductus arteriosus.</p><h4>Clefts vs pouches</h4><table class='tbl-wrap'><thead><tr><th></th><th>Clefts (grooves)</th><th>Pouches</th></tr></thead><tbody><tr><td><strong>Position and lining</strong></td><td>External, <strong>ectoderm</strong> (squamous)</td><td>Internal, <strong>endoderm</strong></td></tr><tr><td><strong>Fate</strong></td><td>Only <strong>cleft 1</strong> persists, as the external auditory canal; clefts 2 to 4 obliterate</td><td>Pouch spaces close, but pouch endoderm differentiates into glands and epithelium</td></tr><tr><td><strong>If it fails</strong></td><td>Cyst, sinus, or fistula lined by <strong>squamous</strong> epithelium</td><td>Cyst or sinus lined by <strong>respiratory or glandular</strong> epithelium</td></tr></tbody></table><p><strong>Pouch derivatives:</strong> pouch 1 = middle ear and Eustachian tube; pouch 2 = palatine tonsil; pouch 3 = inferior parathyroid and thymus; pouch 4 = superior parathyroid.</p><figure class='note-fig'><img class='zoomable' src='assets/img/figures/branchial_cleft_cyst.png' alt='Branchial cleft cyst' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Explains second branchial cleft anomalies and the classic tract from a neck pit anterior to the SCM up to the tonsillar fossa.</figcaption></figure>"
      },
      {
        title: "Pouch derivatives",
        tagline: "Pouch derivatives · Glands · Spaces",
        html: "<p>The pouches are endodermal and become glands and spaces (thymus, parathyroids, middle ear, tonsil), contrasting with clefts (their external counterpart), which mostly disappear.</p><table class=tbl-wrap><thead><tr><th>Pouch</th><th>Becomes</th></tr></thead><tbody><tr><td><strong>Pouch 1</strong></td><td>Middle ear cavity + Eustachian tube (also contributes to the tympanic membrane).</td></tr><tr><td><strong>Pouch 2</strong></td><td>Palatine tonsil (crypts/surface epithelium).</td></tr><tr><td><strong>Pouch 3</strong></td><td>Inferior parathyroids + thymus.</td></tr><tr><td><strong>Pouch 4</strong></td><td>Superior parathyroids (+ ultimobranchial body &rarr; C cells).</td></tr></tbody></table><p><strong>Parathyroid Origin and Descent</strong>: <strong>inferior</strong> parathyroids arise from pouch <strong>3</strong>, <strong>superior</strong> parathyroids from pouch <strong>4</strong>, an inversion of the expected numeric order because pouch 3 also carries the thymus, dragging its parathyroids inferiorly past the pouch-4 pair as the thymus descends. This is also why an ectopic inferior parathyroid can end up in the mediastinum with the thymus.</p><p><strong>DiGeorge syndrome</strong> (22q11.2) is failure of pouches 3 and 4, producing absent thymus (T-cell immunodeficiency) and absent parathyroids (hypocalcemia).</p>"
      },
      {
        title: "Waldeyer's ring",
        tagline: "Adenoids · Palatine tonsils · Lymphoid ring",
        html: "<p>A ring of mucosa-associated lymphoid tissue (MALT) encircling the opening of the oral and nasal cavities into the pharynx, first described by Wilhelm von Waldeyer. It is the body's first-line immune \"gatekeeper\" at the crossroads of the respiratory and alimentary tracts, sampling inhaled and ingested antigens.</p><p>The four components, superior to inferior:</p><table class=tbl-wrap><thead><tr><th>Tonsil</th><th>Where and what</th></tr></thead><tbody><tr><td><strong>Pharyngeal tonsil (adenoids)</strong></td><td>Single, midline, in the roof/posterior wall of the nasopharynx. Not seen on routine oral exam (needs mirror/endoscopy).</td></tr><tr><td><strong>Tubal tonsils</strong></td><td>Paired, at the torus tubarius around each Eustachian tube opening. The component students most often forget, and the anatomic link between adenoid disease and middle-ear effusion.</td></tr><tr><td><strong>Palatine tonsils</strong></td><td>Paired, in the tonsillar fossa between the palatoglossal (anterior) and palatopharyngeal (posterior) arches. These are \"the tonsils\" seen on oral exam and graded on the Brodsky scale (0-4+, where 4+ = \"kissing\" tonsils).</td></tr><tr><td><strong>Lingual tonsil</strong></td><td>At the base of the tongue.</td></tr></tbody></table><p>Superior to inferior: adenoid (roof) &rarr; tubal (around the tubes) &rarr; palatine (visible on oral exam) &rarr; lingual (tongue base).</p><p>Immunologically: lymphoid tissue with germinal centers activating B cells against nasally/orally encountered pathogens, sampled through deep epithelial crypts (the palatine tonsil has 10-30 branched crypts, massively expanding surface area but also trapping debris and becoming an infection reservoir). Unlike lymph nodes, tonsils have no afferent lymphatics: antigen reaches them directly across the epithelium.</p><figure class='note-fig'><img class='zoomable' src='assets/img/figures/waldeyer_ring.png' alt='Waldeyer ring' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Describes the ring of lymphoid tissue (adenoids, tubal tonsils, palatine tonsils, lingual tonsil) guarding the aerodigestive entrance.</figcaption></figure>"
      },
      {
        title: "Adenotonsillar growth by age",
        tagline: "Peak ages 2-8 · Lymphoid hyperplasia · Regression",
        html: "<p>Adenoid and tonsillar tissue is small at birth, grows through early childhood, peaks roughly between <strong>ages 2 and 8</strong> (relative to a still-small pharynx), then regresses through adolescence.</p><p>This growth-then-involution curve, layered on repeated viral/bacterial antigen exposure, is exactly why obstructive and infectious tonsil disease clusters in preschool/early-school-age children and becomes far less common in adults, in whom adenoids are usually vestigial.</p><p>Blood supply pearl (bleeding risk): the palatine tonsil is fed mainly by the <strong>tonsillar branch of the facial artery</strong>, with contributions from the ascending pharyngeal, lingual, and descending palatine arteries: all from the external carotid system.</p>"
      },
      {
        title: "The two clinical endpoints",
        tagline: "Recurrent tonsillitis · Obstruction/OSA · Tonsillectomy indication",
        html: "<table class=\"tbl-wrap\"><thead><tr><th>Endpoint</th><th>Mechanism</th><th>Consequences</th></tr></thead><tbody>" +
          "<tr><td><strong>Recurrent tonsillitis</strong></td><td>Repeated infection and inflammation of the palatine tonsils (histologically fibrosis, reduced follicles, strong inflammatory infiltrate).</td><td>Drives the recurrent-infection indication for tonsillectomy (Paradise-criteria frequency).</td></tr>" +
          "<tr><td><strong>Adenotonsillar hypertrophy with obstruction</strong></td><td>Bulk enlargement narrows the nasopharyngeal and oropharyngeal airway. Adenoid hypertrophy also obstructs the Eustachian tube.</td><td>Mouth breathing, snoring, sleep-disordered breathing, and pediatric OSA (now the leading indication for T&A). Otitis media with effusion. Chronic untreated obstruction can cause adenoid facies and, if severe, cor pulmonale.</td></tr></tbody></table>" +
          "<p>Waldeyer's ring is protective lymphoid tissue that predictably enlarges in early childhood, helpful for immunity, but when it over-enlarges or is chronically infected it becomes the anatomic root of recurrent tonsillitis, middle-ear effusion, and pediatric obstructive sleep apnea.</p>"
      }
    ],
    diagrams: [
      {
        kind: "image",
        occlude: true,
        id: "peds-vs-adult-airway",
        title: "Pediatric vs adult airway shape",
        note: "Funnel-shaped vs cylindrical: why a little swelling goes a long way in a child. Name each feature, then reveal.",
        src: "assets/img/figures/pediatric_adult_airway.png",
        source: "Pediatric vs. Adult Airway Anatomy and Geometric Differences.",
        labels: [
          { id:"tongue", text:"Tongue: relatively larger for the airway size in a child, crowding the oropharynx; proportionally smaller relative to airway size in an adult.", box:{x:51.2,y:31.2,w:9.4,h:6.4}, extra:[{x:0.8,y:31.3,w:9.3,h:6.0}] },
          { id:"epiglottis", text:"Epiglottis: omega-shaped and floppier in a child; flatter and stiffer in an adult.", box:{x:51.1,y:44.0,w:10.9,h:5.7}, extra:[{x:0.9,y:44.5,w:10.6,h:5.8}] },
          { id:"larynx", text:"Larynx sits more cephalad (higher) in a child than in an adult.", box:{x:51,y:53,w:9,h:5} },
          { id:"vocal-cords", text:"Vocal cords (glottis): the true vocal folds; in a child this is NOT the narrowest point (the subglottis below it is), but in an adult this IS the narrowest point of the airway.", box:{x:51.4,y:60.1,w:20.9,h:5.3}, extra:[{x:0.9,y:60.6,w:21.0,h:5.3}] },
          { id:"narrowest-point", text:"In a child, the airway is narrowest at the SUBGLOTTIS, not the glottis, so mucosal edema here causes disproportionate obstruction. In an adult, the airway is narrowest at the GLOTTIS (true vocal cords), unlike the child's subglottic narrowing.", box:{x:65.5,y:65.5,w:9,h:7} },
          { id:"subglottis", text:"Subglottis: bounded by the complete cricoid ring, the narrowest fixed point of a child's airway; present in the adult too, but there it is not the narrowest point (the glottis above it is).", box:{x:8.6,y:73.2,w:11.8,h:6.2}, extra:[{x:15.3,y:68.3,w:8.3,h:4.6},{x:59.0,y:73.1,w:11.6,h:5.8}] },
          { id:"cricoid", text:"Cricoid cartilage: the only complete (360-degree) cartilage ring in the airway, defining the subglottis; same landmark in the adult, just further from the narrowest point.", box:{x:52.8,y:81.6,w:17.8,h:5.8}, extra:[{x:2.5,y:81.9,w:17.6,h:5.6}] },
          { id:"trachea", text:"Trachea: continues below the cricoid; shorter overall length and funnel-shaped in a child, roughly cylindrical caliber in an adult.", box:{x:60.8,y:89.5,w:10.1,h:5.7}, extra:[{x:10.0,y:89.6,w:9.8,h:5.5}] },
          { id:"tongue", text:"Tongue: relatively larger for the airway size in a child, crowding the oropharynx; proportionally smaller relative to airway size in an adult.", box:{x:51.2,y:31.2,w:9.4,h:6.4}, extra:[{x:0.8,y:31.3,w:9.3,h:6.0}] },
          { id:"epiglottis", text:"Epiglottis: omega-shaped and floppier in a child; flatter and stiffer in an adult.", box:{x:51.1,y:44.0,w:10.9,h:5.7}, extra:[{x:0.9,y:44.5,w:10.6,h:5.8}] },
          { id:"larynx", text:"Larynx sits more cephalad (higher) in a child than in an adult.", box:{x:51,y:53,w:9,h:5} },
          { id:"vocal-cords", text:"Vocal cords (glottis): the true vocal folds; in a child this is NOT the narrowest point (the subglottis below it is), but in an adult this IS the narrowest point of the airway.", box:{x:51.4,y:60.1,w:20.9,h:5.3}, extra:[{x:0.9,y:60.6,w:21.0,h:5.3}] },
          { id:"narrowest-point", text:"In a child, the airway is narrowest at the SUBGLOTTIS, not the glottis, so mucosal edema here causes disproportionate obstruction. In an adult, the airway is narrowest at the GLOTTIS (true vocal cords), unlike the child's subglottic narrowing.", box:{x:65.5,y:65.5,w:9,h:7} },
          { id:"subglottis", text:"Subglottis: bounded by the complete cricoid ring, the narrowest fixed point of a child's airway; present in the adult too, but there it is not the narrowest point (the glottis above it is).", box:{x:8.6,y:73.2,w:11.8,h:6.2}, extra:[{x:15.3,y:68.3,w:8.3,h:4.6},{x:59.0,y:73.1,w:11.6,h:5.8}] },
          { id:"cricoid", text:"Cricoid cartilage: the only complete (360-degree) cartilage ring in the airway, defining the subglottis; same landmark in the adult, just further from the narrowest point.", box:{x:52.8,y:81.6,w:17.8,h:5.8}, extra:[{x:2.5,y:81.9,w:17.6,h:5.6}] },
          { id:"trachea", text:"Trachea: continues below the cricoid; shorter overall length and funnel-shaped in a child, roughly cylindrical caliber in an adult.", box:{x:60.8,y:89.5,w:10.1,h:5.7}, extra:[{x:10.0,y:89.6,w:9.8,h:5.5}] }
        ]
      },
      {
        kind: "image",
        occlude: true,
        id: "branchial-cleft-track",
        title: "Second branchial cleft tract",
        note: "The classic route from a preauricular/neck pit toward the tonsillar fossa. Name each landmark, then reveal.",
        src: "assets/img/figures/branchial_cleft_cyst.png",
        source: "Second Branchial Cleft Anomalies Anatomic Tract.",
        labels: [
          { id:"tonsil-internal", text:"Tonsillar fossa: the internal (deep) end of the classic second branchial cleft tract.", box:{x:57.4,y:25.8,w:17.0,h:5.3} },
          { id:"scm", text:"Sternocleidomastoid muscle: the tract runs deep to (medial to) this muscle as it courses toward the tonsil, and the external opening classically sits anterior to its lower third.", box:{x:2.2,y:48.0,w:24.0,h:10.1}, extra:[{x:2.3,y:60.8,w:23.9,h:4.9}] },
          { id:"tonsil-callout", text:"Tonsillar fossa: where a persistent second branchial cleft tract terminates internally.", box:{x:6.8,y:26.9,w:16.1,h:9.8} },
          { id:"tract", text:"Second branchial cleft tract: the embryologic remnant that gives rise to branchial cleft cysts, sinuses, and fistulae.", box:{x:58.2,y:38.0,w:19.0,h:9.2} },
          { id:"carotid-sheath", text:"Carotid sheath: the tract runs between the internal and external carotid arteries, close to this neurovascular bundle.", box:{x:75.5,y:54.2,w:16.5,h:4.8} },
          { id:"cyst", text:"Branchial cleft cyst (typical location): presents as a smooth, often fluctuant lateral neck mass anterior to the SCM.", box:{x:75.5,y:62.1,w:21.0,h:10.5} },
          { id:"external-opening", text:"External opening (skin pit): a pit or sinus anterior to the lower SCM; can intermittently drain mucoid fluid or become infected.", box:{x:75.3,y:76.4,w:20.2,h:11.0} }
        ]
      },
      {
        kind: "image",
        occlude: true,
        id: "waldeyers-ring-diagram",
        title: "Waldeyer's ring",
        note: "The lymphoid ring guarding the aerodigestive entrance. Name each component, then reveal.",
        src: "assets/img/figures/waldeyer_ring.png",
        source: "Waldeyer's Ring of Lymphoid Tissue.",
        labels: [
          { id:"tubal-tonsil", text:"Tubal tonsil: lymphoid tissue around the pharyngeal (Eustachian tube) opening, part of Waldeyer's ring though less commonly tested.", box:{x:2.3,y:41.7,w:13.8,h:5.5}, extra:[{x:77.2,y:38.4,w:8.8,h:6.5}] },
          { id:"adenoid", text:"Adenoids (nasopharyngeal tonsil): a single midline mass in the nasopharyngeal roof; hypertrophy is a leading cause of pediatric nasal obstruction and OSA.", box:{x:77.3,y:27.9,w:20.7,h:11.6} },
          { id:"nasopharynx", text:"Nasopharynx: the space behind the nasal cavity where the adenoids sit, bounded inferiorly by the soft palate.", box:{x:76.9,y:47.6,w:16.3,h:6.5} },
          { id:"palatine-tonsil", text:"Palatine tonsil: the paired tonsils visible on oral exam; the ones removed in a routine tonsillectomy.", box:{x:76.9,y:59.1,w:17.7,h:5.5} },
          { id:"oropharynx", text:"Oropharynx: houses the palatine tonsils between the soft palate and the hyoid bone.", box:{x:77.1,y:68.0,w:14.2,h:6.5} },
          { id:"tongue", text:"Tongue: its posterior third (base) carries the lingual tonsil.", box:{x:76.9,y:77.5,w:9.7,h:6.4} },
          { id:"lingual-tonsil", text:"Lingual tonsil: lymphoid tissue at the tongue base; can hypertrophy and contribute to obstructive sleep apnea, especially after tonsillectomy.", box:{x:7.2,y:85.5,w:16.1,h:6.4} }
        ]
      },
      {
        kind: "image",
        occlude: true,
        id: "eustachian-tube-pediatric",
        title: "Pediatric vs adult Eustachian tube angle",
        note: "Same tube, different geometry: shorter and flatter in a child, longer and steeper in an adult. Name each feature, then reveal.",
        src: "assets/img/figures/eustachian_tube_child_adult.png",
        source: "Pediatric vs. Adult Eustachian Tube Orientation and Drainage.",
        labels: [
          { id:"middle-ear", text:"Middle ear (child): the air-filled space medial to the tympanic membrane that the Eustachian tube must ventilate and drain. Middle ear (adult): the same space, ventilated by a longer, steeper Eustachian tube.", box:{x:63.1,y:14.2,w:12.5,h:5.5}, extra:[{x:12.3,y:14.3,w:12.5,h:5.3}] },
          { id:"tympanic-membrane", text:"Tympanic membrane (child): separates the middle ear from the ear canal; retraction/effusion here reflects poor Eustachian tube function. Tympanic membrane (adult): normally well-aerated because the adult Eustachian tube equalizes pressure and drains effectively.", box:{x:53.2,y:58.2,w:13.0,h:10.3} },
          { id:"eustachian-tube", text:"Eustachian tube (child): shorter, floppier, and more horizontal than in an adult, so it drains and ventilates the middle ear less efficiently, predisposing to otitis media. Eustachian tube (adult): longer, stiffer, and angled closer to vertical (roughly 35 to 45 degrees depending on source, up from about 10 degrees at birth), giving more effective drainage and ventilation.", box:{x:17.2,y:63.5,w:13.1,h:10.1} },
          { id:"nasopharynx", text:"Nasopharynx (child): the Eustachian tube's nasopharyngeal opening; the tube's flatter angle here favors reflux of nasopharyngeal secretions into the middle ear. Nasopharynx (adult): the tube's steeper angle here makes reflux far less likely than in a child.", box:{x:67.5,y:78.2,w:15.5,h:5.7}, extra:[{x:17.5,y:78.3,w:15.5,h:5.5}] },
          { id:"child-caption", text:"Child Eustachian tube: shorter, flatter, drains poorly, i.e. the anatomic basis for the high incidence of otitis media in young children.", box:{x:66.9,y:64.1,w:13.2,h:10.3} },
          { id:"middle-ear", text:"Middle ear (child): the air-filled space medial to the tympanic membrane that the Eustachian tube must ventilate and drain. Middle ear (adult): the same space, ventilated by a longer, steeper Eustachian tube.", box:{x:63.1,y:14.2,w:12.5,h:5.5}, extra:[{x:12.3,y:14.3,w:12.5,h:5.3}] },
          { id:"tympanic-membrane", text:"Tympanic membrane (child): separates the middle ear from the ear canal; retraction/effusion here reflects poor Eustachian tube function. Tympanic membrane (adult): normally well-aerated because the adult Eustachian tube equalizes pressure and drains effectively.", box:{x:53.2,y:58.2,w:13.0,h:10.3} },
          { id:"eustachian-tube", text:"Eustachian tube (child): shorter, floppier, and more horizontal than in an adult, so it drains and ventilates the middle ear less efficiently, predisposing to otitis media. Eustachian tube (adult): longer, stiffer, and angled closer to vertical (roughly 35 to 45 degrees depending on source, up from about 10 degrees at birth), giving more effective drainage and ventilation.", box:{x:17.2,y:63.5,w:13.1,h:10.1} },
          { id:"nasopharynx", text:"Nasopharynx (child): the Eustachian tube's nasopharyngeal opening; the tube's flatter angle here favors reflux of nasopharyngeal secretions into the middle ear. Nasopharynx (adult): the tube's steeper angle here makes reflux far less likely than in a child.", box:{x:67.5,y:78.2,w:15.5,h:5.7}, extra:[{x:17.5,y:78.3,w:15.5,h:5.5}] },
          { id:"adult-caption", text:"Adult Eustachian tube: longer, steeper, drains well, one reason acute otitis media becomes far less common after early childhood.", box:{x:60,y:88.5,w:30,h:8} }
        ]
      }
    ]
  },

  /* ==================== CLINICAL TAB ==================== */
  clinical: {
    blocks: [
      {
        id: "ome-vs-aom",
        title: "Otitis media with effusion (OME) vs acute otitis media (AOM)",
        html: "<p>The distinction changes management entirely.</p>",
        table: {
          head: ["", "OME", "AOM"],
          rows: [
            ["Definition", "Fluid behind an intact TM, no acute infection signs", "Acute infection: bulging TM, acute signs/symptoms"],
            ["Symptoms", "Often none, or muffled hearing", "Otalgia, fever, irritability"],
            ["TM appearance", "Dull, effusion, may see air-fluid level", "Bulging, erythematous, opaque"],
            ["First-line management", "Watchful waiting (most resolve in weeks)", "Analgesia for all; then observation vs high-dose amoxicillin (80&ndash;90 mg/kg/day) depending on age/severity. Use amoxicillin-clavulanate if amoxicillin in the prior 30 days, concurrent purulent conjunctivitis, or treatment failure at 48&ndash;72h."]
          ]
        }
      },
      {
        id: "aom-observation-criteria",
        title: "Management of Acute Otitis Media",
        html: "<p><strong>Who can be observed:</strong> Always treat infants &lt;6 months.</p><ul><li>Ages <strong>6&ndash;23 months</strong>: antibiotics if bilateral, severe (T &ge;39&deg;C, moderate/severe otalgia, or otalgia &ge;48h), or otorrhea; otherwise a 48&ndash;72h observation option with shared decision-making and a rescue prescription is reasonable for mild, unilateral disease.</li><li>Ages <strong>&ge;2 years</strong>: observation is an option for non-severe disease.</li><li>If a child on observation worsens or does not improve at 48&ndash;72h, start first-line high-dose amoxicillin. Switch to amoxicillin-clavulanate only when a child already on amoxicillin fails.</li></ul><p><strong>Common organisms:</strong> <em>Streptococcus pneumoniae</em>, non-typeable <em>Haemophilus influenzae</em>, and <em>Moraxella catarrhalis</em>.</p>"
      },
      {
        id: "peds-tna-indications",
        title: "Indications for Tonsillectomy & Adenoidectomy",
        html: "<p><strong>Recurrent infection</strong> (the 'Paradise criteria' as a reference point), each episode documented and meeting defined severity criteria:</p><ul><li>Roughly ≥7 episodes in 1 year</li><li>≥5/year for 2 years</li><li>≥3/year for 3 years</li></ul><p>In current practice, <strong>obstructive sleep-disordered breathing/OSA from adenotonsillar hypertrophy</strong> has become the <strong>leading indication</strong> for T&A, arguably more common now than recurrent infection.</p>"
      },
      {
        id: "intracapsular-tonsillectomy",
        title: "Intracapsular (partial) vs extracapsular (total) tonsillectomy",
        html: "<p>For an <strong>obstructive indication</strong> (sleep-disordered breathing/OSA), <strong>intracapsular tonsillectomy (tonsillotomy)</strong>, which removes the tonsil tissue while preserving the surrounding capsule as a biologic dressing over the pharyngeal muscle, is increasingly preferred. It gives comparable polysomnographic and quality-of-life improvement to total tonsillectomy, with less pain, faster return to normal diet, and substantially <strong>lower post-tonsillectomy hemorrhage</strong> (roughly 1.7% vs 4.1% in large cohorts, with a much lower return-to-OR rate).</p><p>The trade-off is a small risk of <strong>tonsillar regrowth and symptom recurrence</strong> (~2-15% depending on follow-up), so it requires long-term surveillance.</p><p><strong>Extracapsular (total) tonsillectomy</strong> remains preferred when recurrent/chronic tonsillitis is the driving indication, since it definitively removes all tonsil tissue.</p>"
      },
      {
        id: "peds-tna-perioperative",
        title: "Perioperative T&A essentials (AAO-HNS)",
        key: ["Give one dose of IV dexamethasone; no routine antibiotics.", "Never codeine or tramadol under 18.", "Admit age under 3, severe OSA, or comorbidities."],
        html: "<table class='tbl-wrap guideline'><thead><tr><th>Domain</th><th>Recommendation</th><th>Details</th></tr></thead><tbody><tr><td><strong>Steroids</strong></td><td><span class='gl-do'>Give</span> a single intraoperative dose of IV dexamethasone</td><td>~0.5 mg/kg, max ~10-16 mg. Halves postoperative nausea/vomiting and speeds return to a normal diet. Emerging and optional, not established guidance: a short postoperative oral course (0.5 mg/kg on postop days 2, 4, 6) as an analgesic adjunct that may reduce opioid prescriptions without increasing bleeding risk.</td></tr><tr><td><strong>Antibiotics</strong></td><td><span class='gl-dont'>Do not give</span> routine perioperative prophylactic antibiotics</td><td>They do not reduce infection, pain, or bleeding.</td></tr><tr><td><strong>Pain control</strong></td><td><span class='gl-do'>Use</span> scheduled acetaminophen &plusmn; ibuprofen</td><td>Ibuprofen is widely used and not clearly shown to raise bleeding risk. Acetaminophen is preferred first-line in some centers.</td></tr><tr><td><strong>Codeine and tramadol</strong></td><td><span class='gl-dont'>Do not administer or prescribe</span> to any child under 18</td><td>Ultra-rapid CYP2D6 metabolizers can convert codeine to morphine and suffer fatal respiratory depression. Tramadol shares the CYP2D6 mechanism and is likewise contraindicated under 18.</td></tr><tr><td><strong>Disposition</strong></td><td><span class='gl-warn'>Admit</span> high-risk children for postoperative monitoring</td><td>Age &lt;3, severe OSA, comorbidities. Risk of postoperative respiratory compromise.</td></tr></tbody></table>"
      },
      {
        id: "newborn-hearing-screen",
        title: "Newborn hearing screening (1-3-6)",
        html: "<p>The 1-3-6 rule, in order:</p><ol><li><strong>Screen</strong> by 1 month of age (universal newborn hearing screening, using OAE or automated ABR).</li><li><strong>Diagnose</strong> definitively by 3 months if screening fails.</li><li><strong>Begin intervention</strong> (amplification, early intervention services) by 6 months.</li></ol><p>Missing this window measurably worsens speech and language development outcomes.</p>"
      },
      {
        id: "congenital-neck-masses",
        title: "Congenital neck masses by location",
        html: "<p>Location does most of the differential work.</p><p>Thyroglossal duct cyst is the most common congenital neck mass (~70%); branchial cleft anomalies are second (~20%). Location drives the differential.</p><figure class='note-fig'><img class='zoomable' src='assets/img/figures/congenital_neck_masses.png' alt='Congenital neck masses' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Uses anatomic location (midline, lateral anterior to SCM, posterior triangle, preauricular) to differentiate congenital neck mass diagnoses.</figcaption></figure>",
        table: {
          head: ["Location", "Likely diagnosis"],
          rows: [
            ["Midline", "Thyroglossal duct cyst (moves with tongue protrusion/swallowing); <b>image the thyroid before excising</b>, since it may be the only functioning thyroid tissue"],
            ["Lateral, anterior to SCM", "Branchial cleft cyst (2nd arch most common)"],
            ["Posterior triangle", "Cystic hygroma / lymphatic malformation, often present at birth or found prenatally"],
            ["Preauricular", "Preauricular pit/sinus (branchial anomaly), can become infected"]
          ]
        }
      },
      {
        id: "branchial-anomaly-rule",
        title: "Where each branchial anomaly opens internally",
        html: "<p>A branchial anomaly is a remnant that failed to obliterate. Whether it presents as a cyst (no opening), sinus (one opening), or fistula (opens to both skin and pharynx) depends on what persisted, but the <strong>internal opening is fixed by the arch of origin</strong>:</p><ul><li><strong>1st cleft</strong> &rarr; external auditory canal / around the pinna & parotid (near the facial nerve).</li><li><strong>2nd cleft</strong> &rarr; tonsillar fossa (most common).</li><li><strong>3rd & 4th</strong> &rarr; pyriform sinus (3rd = base, 4th = apex; almost always left-sided).</li></ul><p>The internal opening descends in the pharynx as the arch number rises: 1st = ear, 2nd = tonsil, 3rd/4th = pyriform sinus.</p><p>Second-cleft dominance: roughly <strong>90-95%</strong> of all branchial cleft anomalies are 2nd cleft: a lateral neck cyst along the anterior border of the SCM is a 2nd branchial cleft cyst until proven otherwise.</p>"
      },
      {
        id: "second-branchial-cleft-cyst",
        title: "The 2nd branchial cleft cyst",
        html: "<p>Classic picture: a painless, smooth, fluctuant mass at the anterior border of the upper-third SCM, often first noticed or enlarging after an upper respiratory infection. Aspirate resembles \"motor oil\"/cholesterol-crystal fluid.</p><p>The tract runs from the tonsillar fossa, <strong>between the internal and external carotid arteries</strong>, superficial to CN IX and XII, and terminates at the skin anterior to the SCM.</p><p>FNA is useful and accurate for diagnosis in older children/adults, but in an adult over ~40, a \"branchial cleft cyst\" must have a <strong>cystic nodal metastasis from HPV+ oropharyngeal cancer</strong> excluded first.</p><p>Definitive treatment is complete surgical excision of the cyst and any tract; incomplete excision recurs. Drain/treat active infection before elective excision.</p>"
      },
      {
        id: "pyriform-sinus-tract",
        title: "3rd and 4th arch anomalies",
        html: "<p>3rd and 4th arch anomalies both open into the pyriform sinus and course near the thyroid, so they're lumped clinically as <strong>pyriform sinus fistulae</strong>. Almost always <strong>left-sided</strong>.</p><p>Classic presentation: recurrent left-sided neck abscess, or \"acute suppurative thyroiditis\" in a child: an otherwise rare diagnosis that should immediately raise this anomaly.</p><p>Definitive management requires identifying and obliterating the pyriform sinus tract (endoscopic cauterization or open excision), not just draining the abscess.</p>"
      },
      {
        id: "first-branchial-cleft-anomaly",
        title: "1st branchial cleft anomaly",
        html: "<p>Rare (~1% of branchial anomalies) but high-stakes: presents around the angle of the mandible/periauricular region, or as recurrent otorrhea with a normal middle ear.</p><p>The tract runs near or through the facial nerve and parotid, so excision risks CN VII injury and belongs to an experienced surgeon.</p>"
      },
      {
        id: "lateral-vs-midline-neck-masses",
        title: "Lateral vs midline neck masses",
        html: "<p>Midline masses that elevate with tongue protrusion are thyroglossal duct cysts; lateral masses anterior to the SCM are branchial cleft anomalies.</p>",
        table: {
          head: ["Mass", "Location", "Moves with tongue protrusion?", "Origin"],
          rows: [
            ["2nd branchial cleft cyst", "Lateral, anterior to SCM", "No", "2nd cleft remnant"],
            ["Thyroglossal duct cyst", "Midline, near hyoid", "Yes", "Thyroglossal tract"],
            ["Dermoid cyst", "Midline", "No", "Ectodermal inclusion"],
            ["Cystic hygroma / lymphatic malformation", "Posterior triangle", "No", "Lymphatic"]
          ]
        }
      },
      {
        id: "congenital-airway",
        title: "Congenital airway anomalies to recognize",
        html: "<p><strong>Choanal atresia:</strong> newborns are obligate nasal breathers, so bilateral atresia causes cyclical cyanosis that <em>improves with crying</em> (mouth breathing) and worsens at rest; it's part of the CHARGE association.</p><p><strong>Laryngomalacia:</strong> the most common cause of stridor in infants, with inspiratory stridor worse when supine, feeding, or crying; it typically self-resolves within the first 18 to 24 months, but severe cases with growth failure need surgery (supraglottoplasty).</p>"
      },
      {
        id: "congenital-ear-anomalies",
        title: "Congenital & structural ear anomalies",
        html: "<p><strong>Aural atresia and microtia</strong> (absent/malformed ear canal and pinna) occur on a spectrum, often together, and may be isolated or syndromic (<strong>Treacher Collins syndrome</strong>, hemifacial microsomia/<strong>Goldenhar syndrome</strong>).</p><p><strong>Unilateral</strong> cases with a normal contralateral ear can be worked up electively; <strong>bilateral</strong> atresia causes significant conductive hearing loss from birth and is urgent: audiologic assessment and a <strong>bone-conduction hearing device</strong> are needed right away, since there is no ear canal for a conventional aid and the 1-3-6 hearing timeline still applies. Surgical ear canal/pinna reconstruction is deferred to <strong>school age or later</strong> (~age 6+, once rib cartilage is adequate for grafting), so early hearing access has to come from amplification, not surgery.</p><p><strong>Congenital cholesteatoma</strong> is a distinct entity from the acquired cholesteatoma covered in Foundations. It forms behind an <em>intact, normal-looking tympanic membrane</em> in a child with <em>no history of otitis media, perforation, or ear surgery</em>. Because there's no otorrhea to prompt a visit, it is often found incidentally (a pearly-white mass on routine exam) or via conductive hearing loss rather than discharge. Management is still surgical removal; earlier removal limits ossicular erosion.</p>",
        table: {
          head: ["", "Acquired cholesteatoma (Foundations)", "Congenital cholesteatoma"],
          rows: [
            ["History", "Chronic otorrhea, prior perforation/infection", "None, with no history of ear infection or perforation"],
            ["TM appearance", "Retracted/perforated, crusted attic", "Intact, normal-looking"],
            ["Typical clue", "Painless foul otorrhea", "Incidental pearly-white mass, or conductive hearing loss"],
            ["Management", "Surgical removal", "Surgical removal, earlier where possible to limit ossicular erosion"]
          ]
        }
      },
      {
        id: "peds-osa-depth",
        title: "Pediatric OSA",
        html: "<p>Pediatric OSA is diagnosed against a different threshold than adult OSA (adult depth lives in the Sleep Surgery & OSA track): an obstructive <strong>apnea-hypopnea index (AHI) ≥1 event/hour</strong> on polysomnography is abnormal in a child, versus <strong>≥5/hour</strong> in an adult, a much lower bar. <strong>Polysomnography remains the gold standard</strong>, though in practice many children go straight to adenotonsillectomy on a strong clinical picture (snoring, witnessed apneas, gasping) without a preoperative sleep study. AAP/AASM recommend PSG for suspected OSA, while AAO-HNS reserves preoperative PSG for high-risk children (age under 2, obesity, Down syndrome, craniofacial or neuromuscular disease, sickle cell, mucopolysaccharidoses) or when the exam and symptoms do not match.</p><p><strong>Adenotonsillectomy resolves OSA in most otherwise-healthy children, but not all.</strong> Risk factors for <strong>persistent/residual OSA after T&A</strong> include:</p><ul><li>Obesity</li><li><strong>Down syndrome</strong> (macroglossia, midface hypoplasia, hypotonia)</li><li>Other craniofacial syndromes</li><li>Severe preoperative AHI</li></ul><p>These children should get a <strong>postoperative polysomnogram</strong> rather than being assumed cured, since a second driver of obstruction is more likely.</p>"
      },
      {
        id: "neonatal-airway-beyond-laryngomalacia",
        title: "Neonatal upper airway obstruction beyond laryngomalacia",
        html: "<p><strong>Pierre Robin sequence</strong> is a triad of <strong>micrognathia</strong> (small mandible), <strong>glossoptosis</strong> (the tongue falls posteriorly into the airway because the small jaw can't hold it forward), and a <strong>U-shaped cleft palate</strong>. The jaw is the primary abnormality; glossoptosis and the cleft are downstream consequences. Airway obstruction from the retruded tongue is the presenting problem, not the palate itself. Management is a ladder:</p><ol><li><strong>Prone positioning</strong> (lets the tongue fall forward by gravity) and a nasopharyngeal airway, first-line for mild cases.</li><li><strong>Tongue-lip adhesion or mandibular distraction osteogenesis</strong>, for feeding difficulty, growth failure, or significant desaturations.</li><li><strong>Tracheostomy</strong>, reserved as a last resort.</li></ol><p><strong>Vascular ring and tracheomalacia</strong> both cause <strong>biphasic</strong> stridor (inspiratory and expiratory) rather than the predominantly inspiratory, positional stridor of laryngomalacia, and are often worse with feeding.</p><p>A vascular ring (an aberrant great-vessel arrangement encircling the trachea and esophagus) can also cause feeding difficulty or 'dying spells' from esophageal compression.</p><p>Where laryngomalacia is usually a clinical diagnosis, biphasic stridor warrants imaging (barium esophagram, CT/MR angiography) and often <strong>bronchoscopy</strong> to look for external tracheal compression rather than assuming a floppy larynx.</p>"
      },
      {
        id: "rrp-croup-mimic",
        title: "Recurrent respiratory papillomatosis",
        html: "<p><strong>Recurrent respiratory papillomatosis (RRP)</strong>, introduced in Laryngology as an HPV-driven cause of hoarseness, has a distinct pediatric presentation worth knowing on its own.</p><p><strong>Juvenile-onset RRP</strong> is acquired <strong>perinatally</strong>, from a mother with genital HPV (types 6/11) during vaginal delivery, and typically presents between <strong>ages 2 and 4</strong> with progressive hoarseness that, as papillomas enlarge, can progress to stridor and airway compromise.</p><p>Because it is slow and recurrent, it is easy to mistake for recurrent croup or asthma. A child with 'recurrent croup' that doesn't fit the usual single-episode viral pattern, or with progressive voice change alongside noisy breathing, deserves <strong>direct laryngoscopy</strong>, not another course of steroids.</p><p>Disease burden is tracked with the <strong>Derkay staging system</strong>. Because papillomas regrow, management is <strong>repeated surgical debulking</strong> (microdebrider or CO2/KTP laser) rather than a single cure; adjuvant therapy (e.g., <strong>cidofovir</strong>, bevacizumab) is reserved for aggressive, rapidly recurring disease.</p><p>The single biggest lever on juvenile-onset RRP is <strong>prevention</strong>: routine <strong>HPV vaccination</strong> lowers the prevalence of maternal genital HPV infection and, with it, the risk of perinatal transmission.</p>"
      }
    ],
    redFlags: [
      { t: "<b>Bilateral choanal atresia in a newborn</b>: an airway emergency (obligate nasal breathers), needing an oral airway/McGovern nipple and urgent ENT." },
      { t: "<b>Stridor with growth failure or severe apneic episodes</b> in a laryngomalacia-presenting infant: beyond the 'watch and wait' threshold, needing surgical evaluation (supraglottoplasty)." },
      { t: "<b>Congenital neck mass with rapid enlargement, fever, or fluctuance</b>: suggests an infected branchial cleft cyst or abscess." },
      { t: "<b>Missed 1-3-6 hearing-screening window</b>: delayed diagnosis and intervention measurably worsens speech-language outcomes." },
      { t: "<b>Midline neck mass planned for excision without thyroid imaging</b>: must exclude ectopic thyroid first, since a thyroglossal duct cyst excision (Sistrunk) assumes normal thyroid tissue exists elsewhere." },
      { t: "<b>Worsening stridor over weeks with cutaneous hemangiomas</b>: consider subglottic hemangioma (biphasic growth) and the PHACE syndrome association." },
      { t: "<b>Torticollis, neck pain, and refusal to move the neck in a young child</b>: think retropharyngeal abscess or deep neck infection, not just muscular torticollis." },
      { t: "<b>Untreated pediatric OSA</b>: can progress to growth failure, behavioral/attention problems, and, rarely, cor pulmonale if severe and prolonged." },
      { t: "<b>Pierre Robin sequence with feeding difficulty, growth failure, or desaturations</b>: beyond what prone positioning and a nasopharyngeal airway can manage, needing escalation to tongue-lip adhesion or mandibular distraction rather than more time in the prone position." },
      { t: "<b>Progressive hoarseness with new stridor in a toddler, especially if repeatedly labeled 'croup'</b>: think recurrent respiratory papillomatosis and get a laryngoscopy rather than repeating steroids." },
      { t: "<b>Recurrent left-sided neck abscess or suppurative thyroiditis in a child</b>: suspect a 3rd/4th pyriform sinus fistula; image and find the tract rather than repeatedly draining." },
      { t: "<b>'Branchial cleft cyst' first appearing in an adult &gt;40</b>: exclude a cystic metastasis from HPV+ oropharyngeal carcinoma before calling it congenital." },
      { t: "<b>Recurrent otorrhea with a normal-looking middle ear &plusmn; periauricular swelling</b>: consider a 1st branchial cleft anomaly near the facial nerve." },
      { t: "<b>Neonate/infant with hypocalcemia, recurrent infections, and congenital heart disease</b>: think DiGeorge syndrome (pouch 3/4 failure)." }
    ]
  },

  /* ==================== CASES TAB ==================== */
  cases: [
    {
      id: "case-choanal-atresia",
      preview: "Newborn who turns blue at rest and pinks up when crying",
      ukmla: "Nasal obstruction",
      source: "Standard pediatric otolaryngology teaching on choanal atresia.",
      stem: "A newborn has episodes of <b>cyanosis at rest that resolve with crying</b>, and repeated attempts to pass a nasal catheter fail bilaterally.",
      prompts: [
        { q: "What is happening, and why does crying help?", a: "Newborns are <b>obligate nasal breathers</b>; <b>bilateral choanal atresia</b> blocks the nasal airway, and crying opens the mouth, allowing oral breathing and relieving the cyanosis." },
        { q: "What is the immediate management, and what association should be considered?", a: "Secure an oral airway (e.g., a McGovern nipple) urgently and get ENT involved. Screen for the <b>CHARGE association</b> (Coloboma, Heart defects, Atresia choanae, Retardation of growth and development, Genital abnormalities, Ear abnormalities)." }
      ],
      teaching: "A newborn whose cyanosis improves with crying and worsens at rest has an obstructed nose until proven otherwise. Bilateral choanal atresia is an airway emergency in this age group specifically."
    },
    {
      id: "case-recurrent-aom",
      preview: "Preschooler with 6 ear infections in a year and fluid between them",
      ukmla: "Painful ear",
      source: "AAO-HNSF Clinical Practice Guideline: Tympanostomy Tubes in Children (Update), 2022.",
      stem: "A <b>4-year-old</b> has had 6 episodes of acute otitis media in the past 12 months, each treated with antibiotics, with persistent effusion noted between episodes.",
      prompts: [
        { q: "Does this meet criteria for surgical intervention, and what would it be?", a: "This meets the definition of <b>recurrent AOM</b> (3 episodes in 6 months, or 4 in 12 months with 1 in the last 6). With middle ear effusion present at assessment, AAO-HNS recommends offering <b>bilateral tympanostomy tubes</b>, which also treat the effusion's hearing impact. Tubes may not clearly reduce the number of infections." },
        { q: "What would push you toward T&A instead of, or in addition to, tubes?", a: "If there were also <b>obstructive symptoms</b> (snoring, sleep-disordered breathing) from adenotonsillar hypertrophy, adenoidectomy (± tonsillectomy) would be added, since obstructive sleep-disordered breathing is now the leading indication for T&A in children." }
      ],
      teaching: "Recurrent AOM plus persistent effusion is a tympanostomy-tube conversation; add T&A to the conversation only if there's also an obstructive component."
    },
    {
      id: "case-failed-newborn-screen",
      preview: "Newborn fails the hearing screen and the parents are told not to worry",
      ukmla: "Hearing loss",
      source: "Standard pediatric audiology teaching: the 1-3-6 rule.",
      stem: "A newborn fails the automated ABR hearing screen before hospital discharge. The parents are told 'it's probably just fluid, don't worry about it.'",
      prompts: [
        { q: "Is that reassurance appropriate?", a: "Not without a defined follow-up plan. A failed screen requires <b>diagnostic audiologic testing by 3 months of age</b>; dismissing it risks missing the window for early intervention." },
        { q: "What happens if hearing loss is confirmed?", a: "<b>Intervention (amplification, early intervention services) should begin by 6 months</b>. The full '1-3-6' timeline (screen by 1 month, diagnose by 3, intervene by 6) exists because early intervention measurably improves speech-language outcomes." }
      ],
      teaching: "A failed newborn hearing screen is not a reassurance conversation. It's the start of a time-sensitive diagnostic pathway."
    },
    {
      id: "case-thyroglossal-cyst",
      preview: "Child with a midline neck lump that rises when he sticks out his tongue",
      ukmla: "Neck lump",
      source: "Standard pediatric otolaryngology teaching on thyroglossal duct cysts.",
      stem: "A <b>3-year-old</b> has a painless midline neck swelling that moves upward when he sticks out his tongue.",
      prompts: [
        { q: "What is the leading diagnosis, and what confirms it clinically?", a: "<b>Thyroglossal duct cyst</b>. The movement with tongue protrusion (and with swallowing) reflects its embryologic attachment along the thyroglossal duct tract." },
        { q: "What must be done before surgery, and why?", a: "<b>Thyroid ultrasound (± thyroid function tests)</b> to confirm normal thyroid tissue is present in its usual location. In a minority of cases the cyst contains the patient's only functioning thyroid tissue, and removing it without checking could cause surgical hypothyroidism. Definitive treatment is the <b>Sistrunk procedure</b>." }
      ],
      teaching: "<figure class='note-fig'><img class='zoomable' src='assets/img/figures/congenital_neck_masses.png' alt='Congenital neck masses' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Child with a midline neck mass moving with tongue protrusion, diagnosed as thyroglossal duct cyst, requiring thyroid imaging before Sistrunk procedure.</figcaption></figure>Don't excise a midline neck cyst without imaging the thyroid first. 'It's probably just a thyroglossal cyst' still needs that one confirmatory step."
    },
    {
      id: "case-laryngomalacia-vs-hemangioma",
      preview: "Infant stridor since week 2: which features would change the plan?",
      ukmla: "Stridor",
      source: "Standard pediatric airway teaching on laryngomalacia and subglottic hemangioma.",
      stem: "A <b>6-week-old</b> has inspiratory stridor, worse when feeding and lying supine, present since 2 weeks of age. He is gaining weight normally.",
      prompts: [
        { q: "What is the most likely diagnosis, and what is the expected course?", a: "<b>Laryngomalacia</b>, the most common cause of infant stridor, positional and feeding-related, and typically <b>self-resolves within the first 18 to 24 months</b>. Reassurance and monitoring growth is appropriate for mild cases." },
        { q: "What change in this picture would make you reconsider, and what would you consider instead?", a: "<b>Worsening</b> stridor over weeks (rather than stable/improving), growth failure, or cutaneous hemangiomas elsewhere should raise concern for a <b>subglottic hemangioma</b> (biphasic growth pattern, can rapidly enlarge) and its association with <b>PHACE syndrome</b>. This needs direct airway evaluation, not reassurance." }
      ],
      teaching: "Stable or improving stridor in a thriving infant is reassuring for laryngomalacia; worsening stridor is a reason to look for something else, not to wait longer."
    },
    {
      id: "case-pierre-robin",
      preview: "Newborn with a tiny jaw, cleft palate, and obstructed breathing",
      ukmla: "Stridor",
      source: "Standard pediatric craniofacial airway teaching on Pierre Robin sequence.",
      stem: "A newborn has a <b>very small, retruded jaw</b>, a <b>U-shaped cleft palate</b> noted on newborn exam, and noisy, obstructed breathing that improves somewhat prone but still shows intermittent desaturations and difficulty completing feeds.",
      prompts: [
        { q: "What is the diagnosis, and what actually causes the airway obstruction?", a: "<b>Pierre Robin sequence</b>. Micrognathia is the primary abnormality; the small jaw can't hold the tongue forward, so <b>glossoptosis</b> (the tongue falling posteriorly) obstructs the airway. The U-shaped cleft palate is a downstream consequence, not the cause of obstruction." },
        { q: "Given ongoing desaturations and feeding difficulty despite prone positioning, what's next?", a: "This has moved beyond first-line positioning and nasopharyngeal airway. Escalate to <b>tongue-lip adhesion or mandibular distraction osteogenesis</b> to relieve the obstruction; tracheostomy is reserved for cases that fail this step." }
      ],
      teaching: "In Pierre Robin sequence the jaw is the problem and the tongue is the airway threat. The palate cleft comes along for the ride, and persistent desaturations mean positioning alone has failed."
    },
    {
      id: "case-rrp-mimic-croup",
      preview: "Toddler with \"recurrent croup\" and worsening hoarseness between episodes",
      ukmla: "Stridor",
      source: "Standard pediatric laryngology teaching on recurrent respiratory papillomatosis.",
      stem: "A <b>3-year-old</b> has had four episodes of 'croup' over 8 months, each treated with steroids and racemic epinephrine with only partial improvement. Between episodes his voice has become progressively more hoarse, and his parents now notice noisy breathing even when he's calm.",
      prompts: [
        { q: "What should make you doubt the recurrent-croup label?", a: "True viral croup is typically a single self-limited illness following a URI, not four recurrences with progressively worsening interval hoarseness. That pattern instead fits <b>recurrent respiratory papillomatosis (RRP)</b>." },
        { q: "What's the next step, and how did he most likely acquire it?", a: "<b>Direct laryngoscopy</b> to look for papillomas, not another course of steroids. Juvenile-onset RRP is acquired <b>perinatally</b> from maternal genital HPV (types 6/11) during vaginal delivery." }
      ],
      teaching: "Progressive interval hoarseness plus recurrent 'croup' that doesn't fit the usual viral pattern is a laryngoscopy indication, not a repeat-steroids indication."
    },
    {
      id: "case-pediatric-airway-foreign-body",
      preview: "Toddler with 2 weeks of cough and wheeze and a normal chest X-ray",
      ukmla: "Stridor",
      source: "Standard pediatric airway teaching on foreign body aspiration; AAP clinical guidance on pediatric foreign-body management.",
      stem: "A <b>20-month-old</b> is brought in with a <b>2-week history</b> of persistent cough and intermittent wheeze that hasn't improved with an albuterol trial. His mother recalls no choking episode, though he was playing near a bowl of popcorn and small toy blocks around when the cough began. He is afebrile and well-grown; a chest X-ray was read as <b>normal</b>.",
      prompts: [
        { q: "Does the absence of a witnessed choking event, or a normal chest X-ray, rule out foreign body aspiration?", a: "No. <b>Pediatric airway foreign body aspiration</b> peaks between <b>ages 1 and 3 years</b>, when children explore orally and lack molars to fully chew, and caregivers often never witness the event. The classic triad (cough, wheeze, and decreased breath sounds) is frequently <b>incomplete or absent</b>, especially once the acute phase passes. Most aspirated foreign bodies (peanuts, popcorn, toy fragments) are <b>radiolucent</b>, so a normal plain film does not exclude the diagnosis." },
        { q: "What imaging beyond a standard inspiratory chest X-ray would help, and what are you looking for?", a: "<b>Inspiratory-expiratory films</b> (or a <b>lateral decubitus</b> series in a child too young to cooperate) looking for <b>air-trapping</b>: a ball-valve effect where the affected lung fails to deflate on expiration (or the down lung fails to collapse in decubitus positioning), causing unilateral hyperinflation. The object itself is rarely seen; the indirect sign of trapped air is often the only clue." },
        { q: "Would it matter if the object were a button battery rather than a toy block or food item?", a: "Yes. This is the key organic/inorganic distinction. A <b>button battery</b> in the airway (or esophagus) is a <b>true emergency</b>: it causes <b>liquefactive necrosis</b> of surrounding tissue within hours via generated current, and needs emergent removal, not routine scheduling. <b>Organic material</b> (peanuts, other food) is not as immediately tissue-destructive but provokes an <b>intense local inflammatory reaction</b> the longer it sits, making removal progressively harder, so even 'routine' organic foreign bodies should not be delayed." },
        { q: "What is the definitive diagnostic and therapeutic step here, regardless of what the imaging shows?", a: "<b>Rigid bronchoscopy</b> under general anesthesia. It is both diagnostic (directly visualizes the airway) and therapeutic (allows controlled extraction with rigid grasping forceps while maintaining ventilation). A high-suspicion history (even without positive imaging) is enough to proceed to bronchoscopy; imaging supports the decision but a negative film should not stop it." }
      ],
      teaching: "Pediatric airway foreign body aspiration peaks at ages 1-3, the classic triad is often absent, and most objects are radiolucent. A normal CXR doesn't clear the diagnosis, and rigid bronchoscopy remains both the definitive test and the treatment."
    },
    {
      id: "case-pediatric-retropharyngeal-abscess",
      preview: "Febrile preschooler after a cold with a stiff neck, muffled voice, and drooling",
      ukmla: "Neck lump",
      source: "Standard pediatric otolaryngology teaching on deep neck space infections; AAP/AAO-HNSF guidance on pediatric retropharyngeal abscess.",
      stem: "A <b>3-year-old</b> has had <b>4 days of fever</b> and reduced oral intake following a recent upper respiratory infection. On exam she holds her neck <b>rigidly extended</b> and cries when you try to flex or rotate it, her voice sounds <b>muffled</b>, and she is <b>drooling</b>.",
      prompts: [
        { q: "What diagnosis fits neck stiffness, muffled voice, and drooling in a young febrile child, and why does she extend rather than flex her neck?", a: "<b>Retropharyngeal abscess</b>, typically a disease of children <b>under 6 years</b>, arising when a preceding URI/pharyngitis seeds the retropharyngeal lymph nodes, which suppurate. The child <b>extends</b> the neck to maximize airway calibre and avoid pressure on the inflamed prevertebral space; flexion and rotation are painful, producing torticollis and neck stiffness that can be mistaken for meningitis or muscular torticollis." },
        { q: "What would a lateral neck X-ray show, and what's a simple threshold to remember?", a: "<b>Widened prevertebral soft tissue</b>, classically cited as <b>&gt;7mm at C2</b> or <b>&gt;14mm at C6</b> in a child, though a simpler pediatric rule of thumb is comparing the prevertebral soft-tissue width to the width of the adjacent vertebral body: soft tissue clearly wider than the vertebral body it sits against is abnormal. A lateral neck film is a useful, quick screening test but is not definitive on its own." },
        { q: "What is the definitive imaging study, and what key distinction must it make?", a: "<b>Contrast-enhanced CT of the neck</b>. It distinguishes a discrete, drainable <b>abscess</b> (a rim-enhancing fluid collection) from <b>phlegmon</b> (diffuse inflammatory infiltration without an organized collection), a distinction that directly changes management." },
        { q: "How does management differ between phlegmon and a true abscess?", a: "<b>Phlegmon</b> can often be managed with <b>IV antibiotics alone</b> and close observation, since there is no collection to drain. A well-defined or enlarging <b>abscess</b>, especially with airway compromise, sepsis, or failure to improve on antibiotics, needs <b>surgical incision and drainage</b> in addition to IV antibiotics." }
      ],
      teaching: "<figure class='note-fig'><img class='zoomable' src='assets/img/figures/cervical_fascia_danger_space.png' alt='Cervical fascia danger space' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Young child with fever, rigid neck extension, muffled voice, and drooling from a retropharyngeal abscess, diagnosed with contrast CT distinguishing abscess from phlegmon.</figcaption></figure>Pediatric retropharyngeal abscess presents in a child typically under 6 with fever, neck stiffness/torticollis, muffled voice, and drooling after a preceding URI; a widened prevertebral space on lateral X-ray screens for it, but contrast CT is what separates a drainable abscess from phlegmon and decides whether surgery joins IV antibiotics."
    }
  ],

  /* ==================== CARDS TAB ==================== */
  cards: [
    { id:"peds-airway-anatomy-card", tags: ["PE", "anatomy"], milestones:["MK1","PC7"], ukmla:"Stridor", source:"Standard pediatric airway anatomy teaching.", front:"Name three ways a child's airway anatomy differs from an adult's, and why it matters.",
      back:"<strong>Funnel-shaped</strong> (narrowest at the subglottis, not the glottis), larynx <strong>more cephalad</strong> (~C3-4), and a <strong>larger tongue/tonsils relative to airway size</strong> with a floppier, omega-shaped epiglottis. Together, these mean small amounts of airway edema cause disproportionately severe obstruction compared to an adult.<figure class='note-fig'><img class='zoomable' src='assets/img/figures/pediatric_adult_airway.png' alt='Pediatric adult airway' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Flashcard on three anatomic differences between a child&#39;s and an adult&#39;s airway (funnel shape, cephalad larynx, floppy epiglottis).</figcaption></figure>" },
    { id:"et-tube-child-card", tags: ["PE", "anatomy"], milestones:["MK1","PC7"], ukmla:"Painful ear", source:"Standard pediatric otologic anatomy teaching.", front:"Why does a child's Eustachian tube anatomy predispose to otitis media?",
      back:"It is <strong>shorter, more horizontal, and less angled</strong> than an adult's, draining the middle ear less efficiently and allowing nasopharyngeal secretions to reflux more easily. This is why otitis media is predominantly a disease of early childhood.<figure class='note-fig'><img class='zoomable' src='assets/img/figures/eustachian_tube_child_adult.png' alt='Eustachian tube child adult' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Flashcard on why a child&#39;s Eustachian tube anatomy predisposes to otitis media.</figcaption></figure>" },
    { id:"waldeyers-ring-card", tags: ["PE", "anatomy"], milestones:["MK1","PC7"], ukmla:"Sore throat", source:"Standard pediatric anatomy teaching.", front:"What structures make up Waldeyer's ring?",
      back:"<strong>Adenoids</strong> (nasopharyngeal tonsil), paired <strong>palatine tonsils</strong>, and the <strong>lingual tonsil</strong>: a ring of lymphoid tissue at the aerodigestive entrance that hypertrophies with recurrent antigen exposure in childhood.<figure class='note-fig'><img class='zoomable' src='assets/img/figures/waldeyer_ring.png' alt='Waldeyer ring' loading='lazy' tabindex='0' role='button' aria-label='Enlarge figure'><figcaption>Flashcard on the structures composing Waldeyer&#39;s ring.</figcaption></figure>" },
    { id:"branchial-cleft-anatomy-card", tags: ["PE", "anatomy"], milestones:["MK1","PC7"], ukmla:"Neck lump", source:"Standard pediatric embryology teaching.", front:"Where does a second branchial cleft anomaly classically track, and where does it present?",
      back:"From a pit/sinus <strong>anterior to the sternocleidomastoid</strong> in the lower neck, tracking along the carotid sheath up toward the <strong>tonsillar fossa</strong>. This is the anatomic basis for the classic branchial cleft cyst location." },
    { id:"ome-vs-aom-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], ukmla:"Painful ear", source:"AAO-HNS CPG: Otitis Media with Effusion (Update), 2016; AAP CPG: Acute Otitis Media, 2013.", front:"How do OME and AOM differ, and what is first-line management for each?",
      back:"<strong>OME:</strong> fluid behind an intact TM without acute infection signs, often asymptomatic. First-line is <strong>watchful waiting</strong> (most resolve in weeks). <strong>AOM:</strong> a bulging, erythematous TM with acute symptoms (otalgia, fever), managed with observation or <strong>amoxicillin</strong> depending on age and severity." },
    { id:"aom-treatment-card", tags: ["PE", "pharm"], milestones:["SBP3","PC7"], ukmla:"Painful ear", source:"AAP Clinical Practice Guideline: Diagnosis and Management of Acute Otitis Media, 2013.", front:"What determines whether a child with AOM gets watchful waiting vs immediate antibiotics?",
      back:"<strong>Immediate antibiotics</strong> for: age &lt;6 months (any AOM); otorrhea or severe symptoms (T &ge;39&deg;C, moderate-severe or &ge;48h otalgia) at any age; and children 6-23 months with <strong>bilateral</strong> AOM. <strong>Observation</strong> for 48-72h (shared decision-making, with analgesia and assured follow-up) is an option for 6-23 months with non-severe <strong>unilateral</strong> AOM, and for &ge;24 months with non-severe unilateral or bilateral AOM. First-line is <strong>high-dose amoxicillin</strong> (80-90 mg/kg/day divided BID). Use high-dose <strong>amoxicillin-clavulanate</strong> first-line instead when <em>H. influenzae</em> is likely: antibiotics in the prior 30 days, concurrent purulent conjunctivitis, or TM rupture. <strong>Duration:</strong> 10 days if &lt;2 years or severe; 7 days for ages 2-5; 5-7 days for &ge;6 years with mild-moderate disease. Avoid macrolides (pneumococcal resistance)." },
    { id:"tna-indications-card", tags: ["PE", "clinical"], milestones:["PC7","PC9"], ukmla:"Sore throat", source:"AAO-HNSF Clinical Practice Guideline: Tonsillectomy in Children (Update), 2019.", front:"What are the two main indication categories for pediatric tonsillectomy/adenoidectomy?",
      back:"<strong>Recurrent infection</strong> meeting frequency criteria (historically referenced against the Paradise criteria: ~7/yr, 5/yr×2yrs, or 3/yr×3yrs), and <strong>obstructive sleep-disordered breathing/OSA</strong> from adenotonsillar hypertrophy, now the <strong>leading indication</strong> for T&A in current practice." },
    { id:"intracapsular-tonsillectomy-card", tags: ["PE", "clinical"], milestones:["PC7","PC9"], ukmla:"Sore throat", source:"Blackshaw et al., Cochrane Database Syst Rev, 2020; Loh et al., Int J Pediatr Otorhinolaryngol, 2024.", front:"For an obstructive (OSA) indication, <span class=\"cloze-blank\">[...]</span> tonsillectomy is increasingly preferred over total tonsillectomy because it roughly halves post-tonsillectomy bleeding, at the cost of a small risk of regrowth.",
      back:"For an obstructive (OSA) indication, <mark class=\"cloze-answer\">intracapsular (partial)</mark> tonsillectomy (tonsillotomy) is increasingly preferred over total tonsillectomy because it roughly halves post-tonsillectomy bleeding (and markedly lowers return-to-OR rates), at the cost of a small risk of tonsillar regrowth/recurrence. Total (extracapsular) tonsillectomy is still preferred when recurrent/chronic tonsillitis is the indication." },
    { id:"peds-tna-perioperative-card", tags: ["PE", "pharm"], milestones:["PC7","SBP3"], ukmla:"Sore throat", source:"Mitchell et al., AAO-HNS Tonsillectomy in Children Update, Otolaryngol Head Neck Surg, 2019.", front:"In pediatric tonsillectomy, a single intraoperative dose of <span class=\"cloze-blank\">[...]</span> reduces nausea/vomiting, while routine perioperative antibiotics are not recommended and codeine is contraindicated.",
      back:"In pediatric tonsillectomy, a single intraoperative dose of <mark class=\"cloze-answer\">IV dexamethasone (~0.5 mg/kg)</mark> reduces PONV and speeds return to normal diet. Routine perioperative prophylactic antibiotics are not recommended (no benefit for infection/pain/bleeding), and codeine is contraindicated post-T&A because ultra-rapid CYP2D6 metabolizers risk fatal respiratory depression. Base analgesia on scheduled acetaminophen &plusmn; ibuprofen." },
    { id:"ear-tubes-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], ukmla:"Painful ear", source:"AAO-HNSF Clinical Practice Guideline: Tympanostomy Tubes in Children (Update), 2022.", front:"What are the indications for tympanostomy tube placement?",
      back:"<strong>Recurrent AOM</strong> (with intervening effusion), or <strong>persistent OME ≥3 months</strong> with associated hearing loss or other concern (speech delay, at-risk child). Tubes ventilate the middle ear and reduce both infection frequency and effusion-related hearing impact." },
    { id:"newborn-hearing-screen-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], ukmla:"Hearing loss", source:"Standard pediatric audiology teaching: the 1-3-6 rule.", front:"What is the '1-3-6 rule' for newborn hearing screening?",
      back:"<strong>Screen</strong> by <strong>1 month</strong> (universal newborn hearing screening, using OAE or automated ABR), <strong>diagnose</strong> by <strong>3 months</strong> if screening fails, <strong>intervene</strong> (amplification/early intervention) by <strong>6 months</strong>. Missing this window measurably worsens speech-language outcomes." },
    { id:"congenital-hl-causes-card", tags: ["PE", "clinical"], milestones:["PC7","MK3"], ukmla:"Hearing loss", source:"Standard pediatric audiology/genetics teaching.", front:"What are the leading causes of congenital sensorineural hearing loss?",
      back:"<strong>Genetic</strong> (most common single cause: <strong>connexin 26 / GJB2</strong> mutations), <strong>congenital CMV infection</strong> (leading non-genetic/infectious cause), and <strong>syndromic</strong> causes (Usher, Waardenburg, Pendred syndromes among others). Confirming congenital CMV requires testing (saliva/urine PCR) within the <strong>first ~3 weeks of life</strong>; after that, a positive test can't distinguish congenital from postnatal infection. Symptomatic congenital CMV (including CNS involvement/SNHL) is treated with oral <strong>valganciclovir</strong> (16 mg/kg/dose BID) for 6 months in moderate-severe disease, or ~6 weeks for isolated SNHL, with weekly neutrophil monitoring for neutropenia. CMV-related SNHL is frequently delayed/progressive, so ~40% of affected infants pass the newborn screen and need ongoing audiologic surveillance." },
    { id:"congenital-neck-mass-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on congenital neck masses.", front:"How does location differentiate congenital neck masses?",
      back:"<ul><li><strong>Midline</strong> → thyroglossal duct cyst (moves with tongue protrusion).</li><li><strong>Lateral, anterior to SCM</strong> → branchial cleft cyst.</li><li><strong>Posterior triangle</strong> → cystic hygroma/lymphatic malformation.</li><li><strong>Preauricular</strong> → preauricular pit/sinus.</li></ul>" },
    { id:"thyroglossal-cyst-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], redFlag:true, ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching.", front:"What must be confirmed before excising a suspected thyroglossal duct cyst, and what is the definitive operation?",
      back:"Confirm <strong>normal thyroid tissue exists in its usual location</strong> (ultrasound ± thyroid function), since the cyst may be the patient's only functioning thyroid tissue. Definitive treatment is the <strong>Sistrunk procedure</strong> (removes the cyst, the central hyoid bone segment, and the tract to the tongue base to minimize recurrence)." },
    { id:"branchial-cleft-cyst-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching.", front:"What is the most common branchial cleft anomaly, and where does it present?",
      back:"A <strong>second branchial cleft</strong> anomaly, presenting as a cyst, sinus, or fistula <strong>anterior to the sternocleidomastoid</strong>, sometimes tracking toward the tonsillar fossa. Can become infected and present acutely as a tender, enlarging neck mass." },
    { id:"choanal-atresia-card", tags: ["PE", "clinical"], milestones:["PC7","PC1"], redFlag:true, ukmla:"Nasal obstruction", source:"Standard pediatric otolaryngology teaching.", front:"Why is bilateral choanal atresia an emergency, and what association should be screened for?",
      back:"Newborns are <strong>obligate nasal breathers</strong>, so bilateral atresia causes cyclical cyanosis at rest that improves with crying. Secure an oral airway urgently and screen for the <strong>CHARGE association</strong> (Coloboma, Heart defects, Atresia choanae, Retardation of growth and development, Genital/ear abnormalities)." },
    { id:"laryngomalacia-card", tags: ["PE", "clinical"], milestones:["PC7","PC6"], ukmla:"Stridor", source:"Standard pediatric airway teaching on laryngomalacia.", front:"What is laryngomalacia, and what is its typical course?",
      back:"The <strong>most common cause of stridor in infants</strong>: collapse of floppy supraglottic structures on inspiration, worse when <strong>supine, feeding, or crying</strong>. Typically <strong>self-resolves within the first 18 to 24 months</strong>; severe cases with growth failure or significant apnea need surgery (supraglottoplasty)." },
    { id:"subglottic-hemangioma-card", tags: ["PE", "clinical"], milestones:["PC7","PC6"], redFlag:true, ukmla:"Stridor", source:"Standard pediatric airway teaching on subglottic hemangioma.", front:"What should make you reconsider a diagnosis of simple laryngomalacia in favor of subglottic hemangioma?",
      back:"<ul><li><strong>Reconsider laryngomalacia when:</strong> stridor is <strong>worsening</strong> (rather than stable/improving) over weeks, growth follows a <strong>biphasic pattern</strong> typical of infantile hemangiomas, or there are <strong>cutaneous hemangiomas elsewhere</strong> raising concern for <strong>PHACE syndrome</strong>.</li><li>Needs direct airway evaluation; first-line medical treatment is <strong>propranolol</strong>.</li><li>Propranolol is typically titrated to <strong>~2-3 mg/kg/day</strong> divided 2-3 times daily, continued ~6-12 months, with airway clearance rates ~96%. Give after feeds and hold when the infant is ill/not feeding (hypoglycemia risk).</li><li><strong>Screen for PHACE syndrome</strong> before high-dose therapy, since large segmental facial/PHACE hemangiomas may warrant a lower dose and cerebrovascular imaging first.</li></ul>" },
    { id:"peds-osa-card", tags: ["PE", "clinical"], milestones:["PC7","PC9"], ukmla:["Snoring","Obstructive sleep apnoea"], source:"Standard pediatric sleep medicine teaching.", front:"What is the leading cause of pediatric OSA, and the first-line treatment?",
      back:"<strong>Adenotonsillar hypertrophy</strong> is the leading cause, unlike adult OSA, which is driven more by obesity and soft-tissue redundancy. First-line treatment is <strong>adenotonsillectomy</strong>, not CPAP, which is the adult first-line." },
    { id:"cleft-lip-palate-card", tags: ["PE", "clinical"], milestones:["PC7","SBP2"], scope:"sub-I", ukmla:"Neck lump", source:"Standard pediatric craniofacial teaching.", front:"Cleft palate disrupts normal <span class=\"cloze-blank\">[...]</span>, causing a very high rate of chronic otitis media with effusion, so most affected children need tympanostomy tubes.",
      back:"Cleft palate disrupts normal <mark class=\"cloze-answer\">Eustachian tube function</mark>, causing a very high rate of chronic otitis media with effusion, so most affected children need tympanostomy tubes. Repair is staged: lip around 3 months, palate around 12 months, by a multidisciplinary craniofacial team." },
    { id:"peds-fb-card", tags: ["PE", "clinical"], milestones:["PC7","PC1"], redFlag:true, ukmla:"Ear and nasal discharge", source:"AAP clinical guidance on pediatric foreign bodies; National Capital Poison Center button-battery data.", front:"A <span class=\"cloze-blank\">[...]</span> lodged in the nose, ear canal, or esophagus is a time-critical emergency, causing caustic injury starting within 15 minutes to 2 hours (emergent removal within about 2 hours; honey or sucralfate can be given as an interim measure without delaying removal).",
      back:"A <mark class=\"cloze-answer\">button battery</mark> lodged in the nose, ear canal, or esophagus is a time-critical emergency, causing caustic injury starting within 15 minutes to 2 hours (emergent removal within about 2 hours; honey or sucralfate can be given as an interim measure without delaying removal). Toddlers are the peak age group for foreign bodies generally, since they explore orally and manually without judgment." },
    { id:"peds-neck-infection-card", tags: ["PE", "clinical"], milestones:["PC7","PC1"], redFlag:true, ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on deep neck infections.", front:"What presentation in a young child should make you consider retropharyngeal abscess rather than simple torticollis?",
      back:"<strong>Torticollis with neck pain, refusal to move or extend the neck, fever, and drooling/odynophagia</strong>. This combination points to a <strong>deep neck space infection</strong> (retropharyngeal abscess), not benign muscular torticollis, and warrants urgent imaging (contrast CT neck) and ENT involvement." },
    { id:"microtia-aural-atresia-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], ukmla:"Hearing loss", source:"Standard pediatric otologic teaching on aural atresia and microtia.", front:"In congenital aural atresia, unilateral cases with a normal contralateral ear can be worked up electively, while <span class=\"cloze-blank\">[...]</span> atresia is urgent because it causes significant conductive hearing loss from birth.",
      back:"In congenital aural atresia, unilateral cases with a normal contralateral ear can be worked up electively, while <mark class=\"cloze-answer\">bilateral</mark> atresia is urgent because it causes significant conductive hearing loss from birth. Bilateral cases need audiologic assessment and amplification right away, since the 1-3-6 hearing timeline still applies." },
    { id:"congenital-cholesteatoma-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], ukmla:"Hearing loss", source:"Standard pediatric otologic teaching on congenital cholesteatoma.", front:"Congenital cholesteatoma forms behind an <span class=\"cloze-blank\">[...]</span>, in a child with no history of otitis media, perforation, or ear surgery.",
      back:"Congenital cholesteatoma forms behind an <mark class=\"cloze-answer\">intact, normal-looking tympanic membrane</mark>, in a child with no history of otitis media, perforation, or ear surgery. It's often found incidentally, as a pearly-white mass or conductive hearing loss, rather than the foul otorrhea typical of acquired disease." },
    { id:"bone-anchored-hearing-device-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], ukmla:"Hearing loss", source:"Standard pediatric audiology teaching on bone-conduction amplification.", front:"In bilateral aural atresia, a <span class=\"cloze-blank\">[...]</span> hearing device transmits sound vibration directly through the skull to the inner ear, bypassing the atretic canal and middle ear entirely.",
      back:"In bilateral aural atresia, a <mark class=\"cloze-answer\">bone-conduction</mark> hearing device transmits sound vibration directly through the skull to the inner ear, bypassing the atretic canal and middle ear entirely. It bridges hearing access until a bone-anchored (osseointegrated) implant is usually placed around age 5. Surgical canal reconstruction (atresiaplasty) is considered later only in selected candidates." },
    { id:"pediatric-osa-ahi-card", tags: ["PE", "clinical"], milestones:["PC7","PC9"], ukmla:["Obstructive sleep apnoea","Snoring"], source:"AAP Clinical Practice Guideline: Diagnosis and Management of Childhood Obstructive Sleep Apnea Syndrome, 2012 (reaffirmed); AASM pediatric scoring criteria.", front:"What obstructive AHI defines OSA in a child, and how does it compare to the adult threshold?",
      back:"An obstructive <strong>AHI ≥1 event/hour</strong> on polysomnography is abnormal in a child, far lower than the adult threshold of <strong>≥5/hour</strong> (see Sleep Surgery & OSA track). PSG remains the gold standard, though many children proceed straight to adenotonsillectomy on a strong clinical picture without a preoperative sleep study. PSG is recommended for high-risk children or when the picture is unclear." },
    { id:"peds-osa-post-ta-card", tags: ["PE", "clinical"], milestones:["PC7","PC9"], redFlag:true, ukmla:["Obstructive sleep apnoea","Snoring"], source:"Standard pediatric sleep medicine teaching on residual OSA after adenotonsillectomy.", front:"Children with <span class=\"cloze-blank\">[...]</span> are at high risk of persistent OSA after adenotonsillectomy, due to macroglossia, midface hypoplasia, and hypotonia, and should get a postoperative polysomnogram rather than being assumed cured.",
      back:"Children with <mark class=\"cloze-answer\">Down syndrome</mark> are at high risk of persistent OSA after adenotonsillectomy, due to macroglossia, midface hypoplasia, and hypotonia, and should get a postoperative polysomnogram rather than being assumed cured. Obesity, other craniofacial syndromes, and severe preoperative AHI also raise this risk." },
    { id:"pierre-robin-sequence-card", tags: ["PE", "clinical"], milestones:["PC7","PC1"], redFlag:true, ukmla:"Stridor", source:"Standard pediatric craniofacial airway teaching on Pierre Robin sequence.", front:"In Pierre Robin sequence, the airway obstruction is caused by <span class=\"cloze-blank\">[...]</span>, the tongue falling posteriorly because the small jaw cannot hold it forward, not by the cleft palate itself.",
      back:"In Pierre Robin sequence, the airway obstruction is caused by <mark class=\"cloze-answer\">glossoptosis</mark>, the tongue falling posteriorly because the small jaw cannot hold it forward, not by the cleft palate itself. Micrognathia is the primary abnormality, and the cleft palate is a downstream consequence." },
    { id:"vascular-ring-tracheomalacia-card", tags: ["PE", "clinical"], milestones:["PC7","PC6"], ukmla:"Stridor", source:"Standard pediatric airway teaching on vascular ring and tracheomalacia.", front:"Vascular ring and tracheomalacia both cause <span class=\"cloze-blank\">[...]</span> stridor, inspiratory and expiratory, unlike the predominantly inspiratory, positional stridor of laryngomalacia.",
      back:"Vascular ring and tracheomalacia both cause <mark class=\"cloze-answer\">biphasic</mark> stridor, inspiratory and expiratory, unlike the predominantly inspiratory, positional stridor of laryngomalacia. Biphasic stridor warrants imaging, such as a barium esophagram or CT/MR angiography, rather than assuming a floppy larynx." },
    { id:"rrp-pediatric-card", tags: ["PE", "clinical"], milestones:["PC7","PC6"], ukmla:"Stridor", source:"Standard pediatric laryngology teaching on recurrent respiratory papillomatosis.", front:"Juvenile-onset recurrent respiratory papillomatosis is acquired <span class=\"cloze-blank\">[...]</span>, from a mother with genital HPV types 6/11 during vaginal delivery, and typically presents between ages 2 and 4 with progressive hoarseness that can advance to stridor.",
      back:"Juvenile-onset recurrent respiratory papillomatosis is acquired <mark class=\"cloze-answer\">perinatally</mark>, from a mother with genital HPV types 6/11 during vaginal delivery, and typically presents between ages 2 and 4 with progressive hoarseness that can advance to stridor. It's easily mistaken for recurrent croup, so progressive hoarseness with atypical 'croup' warrants direct laryngoscopy." },
    { id:"hpv-vaccine-rrp-prevention-card", tags: ["PE", "clinical"], milestones:["PC7","SBP1"], ukmla:"Stridor", source:"Standard public-health teaching on HPV vaccination and perinatal RRP transmission.", front:"How does HPV vaccination relate to preventing pediatric recurrent respiratory papillomatosis (RRP)?",
      back:"Juvenile-onset RRP is acquired perinatally from maternal genital HPV (types 6/11). Routine <strong>HPV vaccination</strong> lowers the prevalence of maternal genital HPV infection and, with it, the risk of perinatal transmission. It's a rare example of a vaccine given to one generation reducing a pediatric ENT disease in the next." },
    { id:"branchial-cleft-vs-pouch-card", tags: ["PE", "embryo"], milestones:["MK1","PC7"], ukmla:"Neck lump", source:"Standard embryology teaching on the branchial apparatus.", front:"In the branchial apparatus, clefts are lined by [...] and become skin-side structures, while pouches are lined by [...] and become glands/spaces.",
      back:"Clefts are lined by <strong>ectoderm</strong> (only the 1st persists, as the external auditory canal); pouches are lined by <strong>endoderm</strong> (middle ear, tonsil, thymus, parathyroids)." },
    { id:"branchial-arch-nerves-card", tags: ["PE", "embryo"], milestones:["MK1","PC7"], ukmla:"Neck lump", source:"Standard embryology teaching on the branchial apparatus.", front:"Name the cranial nerve of branchial arches 1, 2, 3, and 4/6 in order.",
      back:"<strong>V3, VII, IX, X</strong> (arch 1 &rarr; V3, arch 2 &rarr; VII, arch 3 &rarr; IX, arch 4 & 6 &rarr; X). The nerve of each arch supplies the muscles derived from that arch." },
    { id:"branchial-arch1-vs-arch2-card", tags: ["PE", "embryo"], milestones:["MK1","PC7"], ukmla:"Neck lump", source:"Standard embryology teaching on the branchial apparatus.", front:"What are the skeletal derivatives of arch 1 vs arch 2?",
      back:"<strong>Arch 1 (V3):</strong> Meckel's cartilage &rarr; malleus + incus; mandible/maxilla; muscles of mastication. <strong>Arch 2 (VII):</strong> Reichert's cartilage &rarr; stapes, styloid process, lesser horn + upper hyoid; muscles of facial expression." },
    { id:"branchial-pouch-derivatives-card", tags: ["PE", "embryo"], milestones:["MK1","PC7"], ukmla:"Neck lump", source:"Standard embryology teaching on the branchial apparatus.", front:"What are the adult derivatives of pouches 1-4?",
      back:"<strong>1</strong> &rarr; middle ear + Eustachian tube; <strong>2</strong> &rarr; palatine tonsil; <strong>3</strong> &rarr; inferior parathyroids + thymus; <strong>4</strong> &rarr; superior parathyroids (+ ultimobranchial body/C cells)." },
    { id:"parathyroid-pouch-inversion-card", tags: ["PE", "embryo"], milestones:["MK1","PC7"], ukmla:"Neck lump", source:"Standard embryology teaching on the branchial apparatus.", front:"Why do the inferior parathyroids come from a lower-numbered pouch than the superior ones?",
      back:"Inferior parathyroids = pouch <strong>3</strong>, superior parathyroids = pouch <strong>4</strong>. Pouch 3 also carries the thymus, which descends and drags the pouch-3 parathyroids inferiorly past the pouch-4 pair." },
    { id:"digeorge-pouches-card", tags: ["PE", "clinical"], milestones:["MK1","PC7"], redFlag:true, ukmla:"Neck lump", source:"Standard embryology teaching on the branchial apparatus.", front:"DiGeorge syndrome (22q11.2) results from failure of pouches [...], causing which two clinical deficits?",
      back:"Pouches <strong>3 and 4</strong> &rarr; absent thymus (T-cell immunodeficiency) and absent parathyroids (hypocalcemia), often with conotruncal cardiac defects." },
    { id:"branchial-anomaly-internal-opening-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on branchial anomalies.", front:"What is the internal opening of 1st, 2nd, and 3rd/4th branchial anomalies?",
      back:"<strong>1st</strong> &rarr; external auditory canal (periauricular/parotid, near CN VII); <strong>2nd</strong> &rarr; tonsillar fossa; <strong>3rd/4th</strong> &rarr; pyriform sinus." },
    { id:"second-branchial-cleft-cyst-tract-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on branchial anomalies.", front:"What is the classic presentation and tract of a 2nd branchial cleft cyst?",
      back:"Painless fluctuant mass at the anterior border of the upper-third SCM, often enlarging after a URI; ~90-95% of branchial anomalies. Tract runs from the tonsillar fossa between the internal and external carotid arteries. Treatment: complete surgical excision." },
    { id:"pyriform-sinus-fistula-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], redFlag:true, ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on branchial anomalies.", front:"A child with recurrent left-sided neck abscess or acute suppurative thyroiditis should raise suspicion for [...].",
      back:"A <strong>3rd/4th branchial (pyriform sinus) fistula</strong>, almost always left-sided. Definitive treatment obliterates the pyriform sinus tract (endoscopic cautery or open excision), not just abscess drainage." },
    { id:"first-branchial-cleft-facial-nerve-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on branchial anomalies.", front:"Why is a 1st branchial cleft anomaly higher-stakes surgically than a 2nd?",
      back:"It sits at the angle of the mandible/periauricular region and its tract runs near or through the facial nerve and parotid; excision risks CN VII injury. Suspect it with recurrent otorrhea and a normal middle ear." },
    { id:"branchial-vs-thyroglossal-exam-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching on congenital neck masses.", front:"How do you distinguish a branchial cleft cyst from a thyroglossal duct cyst on exam?",
      back:"<strong>Branchial</strong> = lateral, anterior to SCM, does not move with the tongue. <strong>Thyroglossal</strong> = midline, near the hyoid, moves up with tongue protrusion/swallowing; confirm normal thyroid before Sistrunk excision." },
    { id:"waldeyers-ring-components-card", tags: ["PE", "anatomy"], milestones:["MK1","PC7"], ukmla:"Sore throat", source:"Standard pediatric anatomy teaching.", front:"Name the four components of Waldeyer's ring from superior to inferior.",
      back:"<strong>Pharyngeal tonsil</strong> (adenoids, nasopharyngeal roof) &rarr; <strong>tubal tonsils</strong> (around the Eustachian tube openings) &rarr; <strong>palatine tonsils</strong> (tonsillar fossa, seen on oral exam) &rarr; <strong>lingual tonsil</strong> (tongue base). Mnemonic: A-T-P-L. The tubal tonsils are the commonly forgotten fourth component." },
    { id:"waldeyers-ring-malt-card", tags: ["PE", "anatomy"], milestones:["MK1","PC7"], ukmla:"Sore throat", source:"Standard pediatric anatomy teaching.", front:"What kind of tissue is Waldeyer's ring, and what makes its antigen sampling distinctive?",
      back:"<strong>Mucosa-associated lymphoid tissue (MALT)</strong> with germinal centers, acting as first-line immune defense at the aerodigestive entrance. It samples antigen through deep epithelial crypts and, unlike lymph nodes, has <strong>no afferent lymphatics</strong>: antigen crosses the epithelium directly." },
    { id:"waldeyers-ring-age-curve-card", tags: ["PE", "clinical"], milestones:["PC7","MK1"], ukmla:"Sore throat", source:"Standard pediatric anatomy teaching.", front:"Why do tonsil and adenoid problems cluster in early childhood?",
      back:"Adenotonsillar lymphoid tissue grows through early childhood (peaking ~ages 2-8 relative to a small pharynx) then regresses in adolescence. This growth curve plus recurrent antigen exposure makes obstructive and infectious tonsil disease a predominantly pediatric problem; adenoids are usually vestigial in adults." },
    { id:"waldeyers-ring-endpoints-card", tags: ["PE", "clinical"], milestones:["PC7","PC9"], ukmla:"Sore throat", source:"Standard pediatric anatomy teaching.", front:"What are the two distinct clinical endpoints of Waldeyer's ring disease?",
      back:"(1) <strong>Recurrent tonsillitis</strong> (repeated palatine tonsil infection &rarr; recurrent-infection indication for tonsillectomy) and (2) <strong>adenotonsillar hypertrophy</strong> causing airway obstruction (snoring, sleep-disordered breathing, pediatric OSA, and Eustachian-tube obstruction &rarr; middle-ear effusion). Obstructive hypertrophy is now the leading indication for T&A." },
    { id:"palatine-tonsil-blood-supply-card", tags: ["PE", "anatomy"], milestones:["MK1","PC9"], ukmla:"Sore throat", source:"Standard pediatric anatomy teaching.", front:"What is the dominant blood supply to the palatine tonsil, and why does it matter?",
      back:"The <strong>tonsillar branch of the facial artery</strong> (with ascending pharyngeal, lingual, and descending palatine contributions), all from the external carotid system. This rich supply explains the post-tonsillectomy hemorrhage risk." }
    ,{ id:"acute-mastoiditis-card", tags: ["PE", "clinical"], milestones:["PC7","PC4"], redFlag:true, scope:"sub-I", ukmla:"Painful ear", source:"AAP Clinical Practice Guideline: Acute Otitis Media, 2013.", front:"What are the signs and management of acute mastoiditis after AOM?",
      back:"Postauricular erythema and swelling with a <strong>protruding auricle</strong> after AOM. Get a <strong>CT temporal bone</strong> if complicated, start IV antibiotics, and consult ENT (myringotomy or mastoidectomy may be needed). Severe headache, cranial nerve palsy, or altered mental status suggests intracranial spread." }
    ,{ id:"peds-neck-mass-red-flags-card", tags: ["PE", "clinical"], milestones:["PC7","PC3"], scope:"sub-I", ukmla:"Neck lump", source:"Standard pediatric otolaryngology teaching.", front:"Which features of a pediatric neck mass should prompt a malignancy workup?",
      back:"A <strong>firm, fixed, or &gt;2 cm</strong> node, a <strong>supraclavicular</strong> location, persistence beyond <strong>4 to 6 weeks</strong> despite treatment, or systemic B symptoms (night sweats, weight loss). These need imaging and biopsy workup (lymphoma is a key concern) rather than observation." }
  ]
});
