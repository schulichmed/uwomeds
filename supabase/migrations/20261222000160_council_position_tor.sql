-- "What this role does" for the council position pages, from the Terms of Reference for the
-- Fall 2025 Hippocratic Council Election (Noor, 2026-12-22). The text is the TOR's own words,
-- laid out as short paragraphs and lists.
-- The TOR describes five roles that have a position page: VP Finance, Athletic Director,
-- Community Relations Director, Global Health Liaison and IT Director. It also describes the
-- Social Media Director, which has no page, so that text is not loaded here.
-- Only an empty "What this role does" is filled: text someone already wrote on the site is
-- never replaced, and "Get involved" is left as it is. Filling an existing row goes through the
-- content_keep_version trigger, so the earlier version is kept as usual.

create temp table tor_position (slug text primary key, about_md text not null);

insert into tor_position (slug, about_md) values
('vp-finance', $md$
The Vice President Finance (VP Finance) portfolio is responsible for managing the finances of the Hippocratic Council and overseeing all finance-related concerns and planning. This VP Finance portfolio is an essential component of the Hippocratic Council and student life, as they arrange funding for all council-led events and student clubs.

### Term

- The position of VP Finance is a two-year role where the elected student will serve for one year as VP Finance Junior followed by a second year as VP Finance Senior.
- This position is elected by the Hippocratic Society during the Hippocratic Council Fall Election, after which they will immediately transition to their role in accordance with the Transitions by-law.

### Accountability

The VP Finance reports to the Hippocratic Council President and is accountable to all members of the Hippocratic Society.

Positions/committees that report to this position:

- Hippocratic Council Funding Committee
- Hippocratic Council External Funding Committee

### Core tasks and responsibilities

The VP Finance Jr./Sr. shall:

- Be one voting member of the Hippocratic Council and Executive for two years.
- Sit on the Hippocratic Council Funding Committee for two (2) years.
- Sit on the Hippocratic Council Fundraising Oversight Committee in accordance with the Partners in Excellence Terms of Reference (Appendix II of the Constitution)
- Chair the External Funding Committee that will meet in the summer.
- Keep a detailed account of all receipts and disbursements in books belonging to the Council.
- Subsequent to requesting budgets from the coordinators of all student organizations, events and portfolios administered by the Council, prepare a budget to be approved by Council within two months of the balance of the new Council being elected in the Fall Election.
- Ensure that all money that comes into their hands for the Society's accounts is deposited in the name of the Society.
- Review the financial transactions and statements of each organization and portfolio at least once during his/her term of office and as often as they deem necessary.
- Complete the clubs budget review in September and January with the Community Relations Directors.
- Be a signing officer for all Hippocratic Council financial accounts, including, but not limited to those held at the University Students’ Council, and Western University.
- Progression from Junior to Senior VP External shall first require the approval of the outgoing Senior VP Finance, President, and Vice President Internal.
- At any given time, at least one of either the Senior or Junior VP Finance will be from the London cohort.

**Reporting Activities Procedure**

- When requested, provide a detailed summary of all work to the Vice President Communications within 48 hours—in the format specified by the Hippocratic Council Vice-President Communications—on all aspects of the portfolio’s work since the last Hippocratic Council meeting.

**Transition Procedure**

- Conduct a proper and effective transition according to the Transitions Procedure by-law of the Hippocratic Council Constitution.
$md$),

('athletics', $md$
The Athletic Director portfolio is responsible for overseeing and planning a variety of athletics-related events. The Athletic Director portfolio aims to contribute to the student experience by providing opportunities for students to engage in extracurricular activities that contribute to a well-rounded student life.

### Term

- The position of Athletic Director is a two year role
- This position is elected by the Hippocratic Society during the Hippocratic Council Fall Election, after which they will immediately transition to their role in accordance with the Transitions by-law.
- The Athletic Director Junior-elect will assume office on October 1st of the year they are elected.

### Accountability

The Athletic Directors reports to the Hippocratic Council Vice President Events and is accountable to all members of the Hippocratic Society.

Positions/committees that report to this position:

- Class Council Athletic Director
- Hippocratic Athletics Committee

### Athletic Director Senior

The Athletic Director Senior shall:

- Oversee all aspects of the Hippocratic Athletics Committee as Chair, ensuring the direction of the portfolio is maintained and improved upon
- Support each member of the portfolio in their roles ensuring a wellness-centred approach to leadership
- Be responsible to the Hippocratic Council concerning all aspects of athletics as they affect medical students while ensuring that all students are informed of athletic events and opportunities.

**Golden Balls/Windsor Cup Tournament**

- Coordinate with each Class’ Athletic Representatives to organize a Golden Balls tournament to occur in april

**MedGames**

- Organize the SSMD teams that will attend MedGames in Quebec.
- Organize the MedGames transportation in coordination with Vice-President Finance for funding and Vice-President Events for support organizing payment

**Reporting Activities Procedure**

- When requested, provide a detailed summary of all work to the Vice President Communications 48 hours prior to the next Hippocratic Council meeting—in the format specified by the Hippocratic Council Vice-President Communications—on the all aspects of the portfolio’s work since the last Hippocratic Council meeting

**Transition Procedure**

- Provide the Hippocratic Council Vice-President Communications with a comprehensive written report—in the style outlined by the Hippocratic Council and detailed in the “Transitions Procedure Bylaw” of the Hippocratic Council Constitution—on the all aspects of their work since their election

**Sit as a voting member on:**

- Hippocratic Athletics Committee [Chair]
- Hippocratic Events Committee
- Hippocratic Council (share vote with Athletics Director Jr)

### Athletic Director Junior

The Athletics Director Junior shall:

- Be a voting member of the Hippocratic Council and Executive for one year, and share a vote with the Athletics Director Senior
- Support the Athletics Director Senior in their planning of MedGames, Golden Balls/Windsor Cup Tournament, and other athletics events
- Transition into the role of Athletics Director Senior at the end of the first year of their term, in accordance with the “Transition Procedure Bylaw”
$md$),

('community-relations', $md$
The Community Relations Director portfolio contributes to many areas of student life by regulating all student clubs and connecting students with the community. The Community Relations Director portfolio aims to provide students with meaningful opportunities to engage with their colleagues and community for a well-rounded and enjoyable student experience.

### Term

- The position of Community Relations Director is a two-year role where the elected student will serve for one year as Community Relations Director Jr. followed by a second year as Community Relations Director Sr.
- This position is elected by the Hippocratic Society during the Hippocratic Council Fall Election, after which they will immediately transition to their role in accordance with the Transitions by-law.

### Accountability

The Community Relations Director Jr./Sr. reports to the Hippocratic Council President and is accountable to all members of the Hippocratic Society.

Positions/committees that report to this position:

- All Hippocratic Council clubs.

### Core tasks and responsibilities

The Community Relations Director Jr./Sr. shall jointly:

- Be one voting member of the Hippocratic Council for two years.
- Bring community information to the students.
- Bring student services to the community in the way of fundraising campaigns and volunteer opportunities.
- Speak as community advocates with the council and medical students and alternatively, as a student advocate with community groups.
- Conduct the local aspects of some CFMS initiatives such as the CFMS Blood Drive (to be headed by the Junior Director).
- Progression from Junior to Senior Director shall first require the approval of the outgoing Senior Director, President, and Vice President Internal.
- In conjunction with the Vice President Communications, update the online Events Calendar (to be headed by the Junior Director).

Act as a liaison between the Council and the medical student run clubs to ensure, in accordance with the Hippocratic Council Clubs Policy:

- That the clubs receive adequate and appropriate funding.
- That there is communication between the clubs to avoid overlap of activities and encourage joint events.
- That there is an open dialogue between the clubs and the Council.

**Reporting Activities Procedure**

- When requested, provide a detailed summary of all work to the Vice President Communications within 48 hours—in the format specified by the Hippocratic Council Vice-President Communications—on all aspects of the portfolio’s work since the last Hippocratic Council meeting.

**Transition Procedure**

- Conduct a proper and effective transition according to the Transitions Procedure by-law of the Hippocratic Council Constitution.
$md$),

('global-health', $md$
The Global Health Liaison portfolio is responsible for all global health activities at SSMD. The portfolio works to educate and advocate students and the community on topics of global health.

### Term

- The position of Global Health Liaison is a two-year role where the elected student will serve for one year as GHA Jr. followed by a second year as GHA Sr.
- This position is elected by the Hippocratic Society during the Hippocratic Council Fall Election, after which they will immediately begin their role while transitioning in accordance with the Transitions by-law.

### Accountability

The GHA reports to the Hippocratic Council President and is accountable to all members of the Hippocratic Society.

Positions/committees that report to this position:

- Global Health Committee (GHC)
- Global Health Advocate(s) (GHA)
- Local Exchange Officer Sr. & Jr (LEO)
- Local Officer(s) of Reproductive and Sexual Health (LORSH)
- Local Officer(s) of Global Health Education (LOGHE)
- Local Officer(s) of Indigenous Health (LOIH)
- Vice-President Global Health Windsor Jr. and Sr.
- Fundraising Director

### Global Health Liaison Senior

Specific duties of the Global Health Liaison (GHL) Sr. shall include:

- Term of Office: Second Year of Two-Year term
- Oversee all aspects of the GHC as Chair, ensuring the direction of the portfolio is maintained and improved upon
- Advocate for student desires for global health programming, as well as keeping students up to date with global health opportunities
- Act as a SSMD voting representative to the CFMS Global Health Program (CFMS GHP) as per CFMS GHP constitution
- Liaise CFMS GHP opportunities and information to the Hippocratic Council and medical students at the SSMD
- Coordinate and participate in any CFMS GHP campaigns, subgroups or committees they deem relevant
- Liaising to medical students will be done through a monthly emailed Global Health Newsletter whereas important emails may also be sent separately
- Present portfolio updates at each Hippocratic Council meeting
- Liaise with the Office of Undergraduate Medical Education and the Office of Internationalization to advocate for student desires for global health programming and opportunities
- Liaise with the CFMS GHP through the CFMS GHP Fall and Spring General Meetings, and participate in the CFMS GHP and CFMS Global Health mailing lists
- Attend meetings of global health subgroups or committees at the SSMD they deem relevant
- Complete an end-of-year report each to be submitted to the Hippocratic Council

**Reporting Activities Procedure**

- The GHL Sr., in collaboration with the GHL Jr., will provide the Hippocratic Council Vice-President External Sr/Jr with a comprehensive written report—in the style outlined by the Hippocratic Council Vice-President Communications—on the all aspects of the GHC’s work since the last Hippocratic Council meeting prior to each monthly Hippocratic Council meeting
- These guidelines also apply to CFMS Global Health Program Committee meetings
- This report must be supplied to the Hippocratic Council Vice-President External Jr/Sr a minimum of three days in advance of the Hippocratic Council meeting for review
- This report will be provided to the Hippocratic Council and the student body as part of Hippocratic Council Newsletters

**Transition Procedure**

- Conduct a proper and effective transition according to the Transitions Procedure by-law of the Hippocratic Council Constitution in cooperation with the GHL Jr.

**Sit as a voting member on:**

- Hippocratic Global Health Committee [Chair]
- Hippocratic Council
- CFMS Global Health Program Committee (CFMS GHP)

### Global Health Liaison Junior

Specific duties of the Global Health Liaison (GHL) Jr. shall include:

- Term of Office: First Year of Two-Year term
- Oversee all aspects of the GHC as Vice-Chair, ensuring the direction of the portfolio is maintained and improved upon
- Liaise with the Office of Undergraduate Medical Education and the Office of Internationalization to advocate for student desires for global health programming and opportunities
- Liaise with the CFMS GHP through the CFMS GHP Fall and Spring General Meetings, and participate in the CFMS GHP and CFMS Global Health mailing lists
- Attend meetings of global health subgroups or committees at the SSMD they deem relevant

**Reporting Activities Procedure**

- Together with the GHL Sr. provide a detailed summary of all portfolio work to the Vice-President External Jr./Sr. to include in their updates to the student body as specified in Reporting Activities Procedure below.

**Transition Procedure**

- Conduct a proper and effective transition according to the Transitions Procedure by-law of the Hippocratic Council Constitution in cooperation with the GHL Sr.

**Sit as a voting member on:**

- Hippocratic Global Health Committee [Vice-Chair]
- Hippocratic Council
- CFMS Global Health Program (CFMS GHP)
$md$),

('it-director', $md$
The Information Technology Director (IT Director) portfolio is responsible for overseeing and maintaining all Hippocratic Council website and online resources. The IT Director portfolio aims to provide students with updated information and resources that are easily and readily accessible through the Schulich Meds website.

### Term

- The position of IT Director is a one-year role.
- This position is elected by the Hippocratic Society during the Hippocratic Council Fall Election, after which they will immediately transition to their role in accordance with the Transitions by-law.

### Accountability

The IT Director reports to the Hippocratic Council President and is accountable to all members of the Hippocratic Society.

### Core tasks and responsibilities

The IT Director shall:

- Be a voting member of the Hippocratic Council for one year.
- Act as webmaster of all Hippocratic Council webspace.
- Be responsible for the creation, upkeep, and content of schulichmeds.com.
- Be responsible for registration of the first year class on schulichmeds.com during Orientation Week, in conjunction with the Vice President Internal.
- Be responsible for completion of projects as identified by the Executive with respect to webpage creation and structure.
- Be responsible for communication with the company hosting the Hippocratic Council web services.
- Report violations of the Hippocratic Council webspace Acceptable Use Policy to the Student Affairs Committee.

**Reporting Activities Procedure**

- When requested, provide a detailed summary of all work to the Vice President Communications within 48 hours—in the format specified by the Hippocratic Council Vice-President Communications—on all aspects of the portfolio’s work since the last Hippocratic Council meeting.

**Transition Procedure**

- Conduct a proper and effective transition according to the Transitions Procedure by-law of the Hippocratic Council Constitution.
$md$);

-- A row that exists with no "What this role does" text: fill it, keep everything else.
update public.content_items i
set data = i.data || jsonb_build_object('about_md', btrim(t.about_md, E' \r\n'))
from tor_position t
join public.council_mailboxes m on m.slug = t.slug
where i.collection = 'position'
  and i.mailbox = m.email
  and coalesce(btrim(i.data->>'about_md'), '') = '';

-- A position with no row yet: add one.
insert into public.content_items (collection, slug, position, mailbox, data)
select 'position', m.slug, 0, m.email, jsonb_build_object('about_md', btrim(t.about_md, E' \r\n'))
from tor_position t
join public.council_mailboxes m on m.slug = t.slug
where not exists (
  select 1 from public.content_items i where i.collection = 'position' and i.mailbox = m.email
);

drop table tor_position;
