# Setting up a Belgian non-profit (ASBL)

A step-by-step checklist for registering Compass as an ASBL (association sans but lucratif) with its
registered office in Wallonia. Written in October 2026 from public guides (see [Sources](#sources)). It is not
legal advice. Check fees and rules against the official pages before you pay or sign anything.

## The legal form

An ASBL is governed by the Code des sociétés et des associations (CSA) of 2019. Because the registered office
is in Wallonia, the statutes, the filings and all official documents must be **in French**.

## Before you start

- [ ] **At least one co-founder.** An ASBL needs **two or more founders**, who can be people or legal entities.
      You plus one trusted person (a friend or relative) is enough. **No notary is needed** for a standard
      ASBL.
- [ ] **A registered office (siège) in French-speaking Wallonia.** If you live abroad, use a relative's address
      or a paid domiciliation service.
- [ ] **A board (organe d'administration) that meets the CSA minimum.** The board normally needs **at least 3
      directors**. If the association has fewer than 3 members, a board of 2 is allowed. Confirm this against
      the current text before you draft.
- [ ] **A disinterested purpose (but désintéressé) and activities (objet).** Write them broadly enough to cover
      how the project might grow, because changing them later means a paid statute amendment. A starting
      point for Compass:

  > L'association a pour but désintéressé de favoriser des liens sociaux authentiques et de lutter contre
  > l'isolement, notamment par le développement et l'exploitation d'outils numériques libres et gratuits, ainsi
  > que par toute activité contribuant directement ou indirectement à la réalisation de ce but.

  (Promoting meaningful social connection and reducing isolation, notably by developing and operating free,
  open-source digital tools, and by any activity that directly or indirectly contributes to this purpose.)

- [ ] **VAT (TVA).** Check whether you need a VAT registration if the association will sell anything, such as
      merchandise. Donations alone usually don't require one. Paid features are ruled out by the commitments
      below.

## Commitments to lock into the statutes

The [constitution](../web/public/md/constitution.md) says it is only legally binding once its provisions are
written into the statutes (Article II). These six commitments must therefore be in the statutes at
registration, not only on the website:

1. No advertising or paid visibility.
2. No subscriptions or premium features.
3. No sale or commercial exploitation of member data.
4. No distribution of profits to founders or members.
5. An asset lock preventing the platform's assets from being transferred to private commercial interests.
6. Restrictions on changing these commitments.

### What the law already gives, and what the statutes must add

| Commitment                        | Already in the CSA?                                                                                                        | What the statutes must add                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1. No ads or paid visibility      | No                                                                                                                         | An explicit ban                                                              |
| 2. No subscriptions or premium    | No                                                                                                                         | An explicit ban, with donations still allowed                                |
| 3. No sale or use of member data  | No. GDPR limits it but does not forbid it with consent                                                                     | An explicit ban                                                              |
| 4. No distribution of profits     | Yes. Art. 1:2 bans any direct or indirect patrimonial advantage to founders, members, directors or anyone else             | Restate it, so the list is complete in one place                             |
| 5. Asset lock                     | Partly. On liquidation the surplus cannot go to members or directors (art. 2:132). Nothing covers a sale while it is alive | A ban on transferring the platform to a for-profit, and a named kind of heir |
| 6. Restrictions on changing these | Partly. Any amendment needs 2/3 of members present and 2/3 of votes; purpose and activities need 4/5 (art. 9:21)           | Make the commitments part of the purpose and activities, so 4/5 applies      |

### Draft clauses (French, to adapt)

> **Article X – Engagements permanents**
>
> Les engagements suivants font partie intégrante du but désintéressé et de l'objet de l'association.
> L'association s'interdit :
>
> 1. de diffuser de la publicité sur sa plateforme et de vendre toute forme de visibilité ou de mise en avant ;
> 2. de subordonner l'accès à sa plateforme, ou à l'une de ses fonctionnalités, à un abonnement ou à tout autre
>    paiement. Les dons volontaires restent autorisés et ne donnent droit à aucun avantage sur la plateforme ;
> 3. de vendre, louer ou céder les données de ses utilisateurs, et de les exploiter à des fins commerciales ;
> 4. de distribuer ou de procurer, directement ou indirectement, un quelconque avantage patrimonial à ses
>    fondateurs, à ses membres, à ses administrateurs ou à toute autre personne, sauf dans le but désintéressé
>    déterminé par les présents statuts ;
> 5. de céder ou de transférer, à titre gratuit ou onéreux, sa plateforme, son nom, ses marques, ses noms de
>    domaine ou ses bases de données à une personne poursuivant un but lucratif.
>
> **Article Y – Dissolution**
>
> En cas de dissolution, l'actif net est affecté à une association ou à une fondation qui poursuit un but
> désintéressé similaire et dont les statuts contiennent des engagements équivalents à ceux de l'article X.
>
> **Article Z – Modification des engagements**
>
> Toute modification des articles X, Y ou Z est une modification du but désintéressé et de l'objet de
> l'association. Elle requiert la majorité des quatre cinquièmes des voix des membres présents ou représentés.

In English: Article X makes the five bans part of the purpose and activities. Article Y sends the net assets,
on dissolution, to a non-profit bound by the same bans. Article Z says that changing any of the three articles
counts as changing the purpose, so it needs four fifths of the votes.

### Limits to know before signing

- [ ] **The lock holds against outsiders, not against the founders.** The "members" who vote in the general
      assembly are the ASBL's legal members (membres effectifs), not the people with an account. With two
      founders as the only legal members, four fifths means both of them. To make commitment 6 hold against
      the founders too, add independent legal members, or write the constitution's member veto into the
      statutes.
- [ ] **The constitution's member veto is not in these clauses.** Account holders would be at most adherent
      members (membres adhérents), whose rights exist only if the statutes spell them out.
- [ ] **A threshold above four fifths is unverified.** Requiring unanimity or an outside party's consent would be
      stronger, but check with a lawyer that such a clause is valid under art. 9:21 before relying on it.
- [ ] **Open source is not an asset the lock can hold.** Anyone may already copy the code under its licence.
      The lock covers the name, the domain, the trademarks and the member database.
- [ ] **Have a Belgian lawyer or ASBL support service read the three articles** before filing.

## Creating the ASBL

1. **Draft the founding deed (acte constitutif) and statutes (statuts)** in French. They must state:
   - the name, followed by "ASBL"
   - that the registered office is in the Walloon Region
   - the purpose and the activities
   - membership rules: admission, resignation and exclusion
   - how the board works: appointment, powers and representation
   - what happens to the assets if the ASBL is dissolved (they must go to a disinterested purpose)
   - the six commitments, as in [Commitments to lock into the statutes](#commitments-to-lock-into-the-statutes)

   Free French model statutes are available from Captain.legal and monasbl.be.

2. **Sign the deed.** Every founder signs.

3. **File with the greffe du tribunal de l'entreprise** for the area of your registered office.
   - **Online (recommended).** Log in to **eGreffe** with your eID and a card reader, fill in the form, upload
     the deed and pay electronically. This works from abroad and is usually cheaper.
   - **On paper.** Send Formulaire I and Formulaire II (for the BCE register), the deed, and proof of payment.

4. **Receive your enterprise number (numéro d'entreprise).** The greffe registers the ASBL in the BCE (Banque-
   Carrefour des Entreprises), and an extract is published in the annexes of the **Moniteur belge** a few days
   later.

5. **Open a bank account** in the ASBL's name, using the enterprise number and the publication.

6. **Register the beneficial owners in the registre UBO** through MyMinfin. For an ASBL, these are the
   directors, the people authorised to represent it, and anyone else with control. **This must be confirmed
   every year, even if nothing has changed.** Founders often miss this step, and missing it can lead to fines.

7. **Start the members register (registre des membres).** A spreadsheet is fine. Keep it at the registered
   office. It is **not** filed with the greffe.

## Cost

Most of the cost is publication fees. As a reference point, Xerius lists about **€279** for publication in the
Moniteur belge and **€177** for the greffe. Check the current rates on the ejustice "frais de publication"
page before paying. Filing online is generally cheaper than filing on paper.

## Ongoing obligations

| What                                                                             | When             |
| -------------------------------------------------------------------------------- | ---------------- |
| Keep accounts (simplified accounts are allowed for small ASBLs)                  | Continuously     |
| Hold the assemblée générale and approve the annual accounts                      | Yearly           |
| File the annual accounts with the greffe                                         | Yearly           |
| File the legal-entities tax return (impôt des personnes morales)                 | Yearly           |
| Confirm the registre UBO entries                                                 | Yearly           |
| Publish board changes, office moves and statute amendments in the Moniteur belge | When they happen |

A Belgian accountant or ASBL support service can handle all of this for a small yearly fee.

## Sources

- [Xerius – Constituer une ASBL](https://www.xerius.be/fr-be/devenir-independant/se-lancer/constituer-asbl)
- [Captain.legal – Créer une ASBL sous le CSA](https://www.captain.legal/be/blog/creer-asbl-belgique-csa/)
- [Degand & Partners – Créer une ASBL en 2026](https://blog.degandpartners.com/fr/article/creer-une-asbl-en-2026-le-guide-complet-de-constitution-et-de-mise-en-conformite-sous-le-csa/30003)
- [Jubel – Vous avez créé une ASBL, et maintenant ?](https://www.jubel.be/fr/vous-avez-cree-une-asbl-et-maintenant-obligations-principales/)
- [Captain.legal – PV d'AG extraordinaire, modification des statuts (art. 9:21)](https://www.captain.legal/be/association/pv-d-ag-extraordinaire-asbl-modification-des-statuts-modele/)
- [IBR-IRE – Liquidation d'ASBL, répartition du patrimoine (art. 1:2 et 2:132)](https://www.ibr-ire.be/fr/actualites/news-detail/liquidation-d-asbl-r-partition-du-patrimoine)
- [Diocèse de Namur – Calendrier des obligations ASBL](https://diocesedenamur.be/wp-content/uploads/2026/03/Revue-communications-janvier_35.pdf)
