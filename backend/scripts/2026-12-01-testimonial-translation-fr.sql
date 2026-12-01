-- The French translation of JamieH's testimonial, the one on the home page.
--
-- Run it once on each database (dev, then prod) after the `testimonial_translations` migration has
-- been applied there, in the Supabase SQL editor or with psql. It finds the testimonial by its
-- author's username, since its id is not the same on every database, and it can be run again: a
-- second run replaces the translation with the text below.
--
-- `home_excerpt` is a cut of `body`, as the original's is: the same sentences, `[…]` where
-- something was left out. To translate another testimonial or add a language, copy this file and
-- change the username, the locale and the three texts (docs/internationalization.md).
insert into testimonial_translations (testimonial_id, locale, headline, body, home_excerpt)
select t.id,
       'fr',
       $fr$C’est encore le début, mais j’apprécie la qualité des profils$fr$,
       $fr$J’utilise des applis et des sites de rencontre depuis un moment, avec un succès mitigé, mais j’ai aussi regretté de les voir devenir des applis où l’on fait défiler des photos, et de voir le peu d’effort que les gens mettent dans leur profil : trop souvent, j’ai lu des personnes dire qu’elles « s’intéressent à la politique » et « cherchent des valeurs communes » sans jamais dire quelle politique ni quelles valeurs ! Quand je lis un profil type sur les autres applis, j’ai l’impression de lire un texte passe-partout qui pourrait décrire n’importe qui.

Ici, sur Compass, l’expérience est très différente. Même s’il n’y a pas encore beaucoup d’inscrits dans ma région (le sud-est de l’Angleterre, au Royaume-Uni), les profils que j’ai vus sur Compass semblent tous écrits par des personnes brillantes, intelligentes et motivées, qui ne sont pas là par hasard et qui sont prêtes à dire qui elles sont et ce qu’elles veulent. Nous ne cherchons pas tous la même chose et nous ne sommes pas tous compatibles, mais les gens s’y investissent bien plus que ce que j’ai vu ailleurs.

C’est l’appli ou le site de rencontre tel que je voudrais qu’il existe, et j’espère qu’il réunira le nombre de membres dont il a besoin pour réussir.$fr$,
       $fr$Quand je lis un profil type sur les autres applis, j’ai l’impression de lire un texte passe-partout qui pourrait décrire n’importe qui. […] Les profils que j’ai vus sur Compass semblent tous écrits par des personnes brillantes, intelligentes et motivées, qui ne sont pas là par hasard et qui sont prêtes à dire qui elles sont et ce qu’elles veulent. Nous ne cherchons pas tous la même chose et nous ne sommes pas tous compatibles, mais les gens s’y investissent bien plus que ce que j’ai vu ailleurs. C’est l’appli ou le site de rencontre tel que je voudrais qu’il existe.$fr$
from testimonials t
where t.author_username = 'Wight1984'
  and t.status = 'approved'
on conflict (testimonial_id, locale) do update
  set headline     = excluded.headline,
      body         = excluded.body,
      home_excerpt = excluded.home_excerpt,
      updated_time = now();

-- What it wrote: one row, with the lengths the table's checks bound.
select t.id, t.author_name, tt.locale, char_length(tt.body) as body_chars, char_length(tt.home_excerpt) as excerpt_chars
from testimonial_translations tt
       join testimonials t on t.id = tt.testimonial_id
where t.author_username = 'Wight1984';
