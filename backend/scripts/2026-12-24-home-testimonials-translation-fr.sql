-- The French of the three testimonials on the home page: Michael's beside the last button, Nate's and
-- JamieH's under the story (docs/ui-redesign-plan.md, blocks 6 and 2b).
--
-- Run it once on prod, in the Supabase SQL editor or with psql. It finds each testimonial by its
-- author's username, and it can be run again: a second run writes the same texts.
--
-- JamieH's testimonial was translated on 2026-12-01 (2026-12-01-testimonial-translation-fr.sql). Its
-- excerpt has since been shortened in English, so only the French excerpt changes here. Do not run
-- that older script again: it would put the long excerpt back.
--
-- Each `home_excerpt` is a cut of its `body`, as the original's is: the same sentences, `[…]` where
-- something was left out (docs/internationalization.md).
begin;

insert into testimonial_translations (testimonial_id, locale, headline, body, home_excerpt)
select t.id, 'fr', tr.headline, tr.body, tr.home_excerpt
from (values
  (
    'mhg1',
    $fr$Un rendez-vous végane dans l’agenda, sans swiper !$fr$,
    $fr$Je suis médecin végane, j’écris des livres, je donne des conférences et je dirige une association à but non lucratif qui cherche à réduire la souffrance. Cela ne me laisse pas beaucoup de temps pour swiper sur les applis habituelles. Sur Compass, j’ai simplement tout écrit sur mon profil et fait circuler mon document en ligne pour que la bonne personne le trouve. Depuis, Compass me prévient chaque jour quand de nouveaux membres partagent mes valeurs. J’ai trouvé beaucoup de femmes qui se consacrent elles aussi à rendre le monde meilleur. Cela s’est si bien passé avec l’une d’elles que nous avons bientôt rendez-vous, et j’ai vraiment hâte ! C’est ainsi que les plateformes de rencontre devraient être, et c’est pourquoi j’ai fait un don avec plaisir. Dès le début, Martin (le fondateur) m’a fait bon accueil ; il écoute vraiment les membres pour améliorer leur expérience, par exemple en ajoutant des espaces pour les véganes et les altruistes efficaces.$fr$,
    $fr$Sur Compass, j’ai simplement tout écrit sur mon profil […]. J’ai trouvé beaucoup de femmes qui se consacrent elles aussi à rendre le monde meilleur. Cela s’est si bien passé avec l’une d’elles que nous avons bientôt rendez-vous, et j’ai vraiment hâte !$fr$
  ),
  (
    'nate',
    null,
    $fr$Quelques heures sur Compass ont donné de meilleurs résultats que des semaines à swiper sur d’autres applis. J’adore la quantité de détails que l’on peut mettre dans chaque profil, ainsi que la possibilité de définir des filtres et d’entrer en contact avec des gens sur une plateforme totalement libre d’incitations financières perverses.$fr$,
    $fr$Quelques heures sur Compass ont donné de meilleurs résultats que des semaines à swiper sur d’autres applis.$fr$
  )
) as tr (username, headline, body, home_excerpt)
  join testimonials t on t.author_username = tr.username and t.status = 'approved'
on conflict (testimonial_id, locale) do update
    set headline     = excluded.headline,
        body         = excluded.body,
        home_excerpt = excluded.home_excerpt,
        updated_time = now();

update testimonial_translations tt
set home_excerpt = $fr$Quand je lis un profil type sur les autres applis, j’ai l’impression de lire un texte passe-partout qui pourrait décrire n’importe qui. […] Les gens s’y investissent bien plus que ce que j’ai vu ailleurs.$fr$,
    updated_time = now()
from testimonials t
where t.id = tt.testimonial_id
  and tt.locale = 'fr'
  and t.author_username = 'Wight1984'
  and t.status = 'approved';

commit;

-- What it wrote: three rows.
select t.id,
       t.author_name,
       tt.locale,
       char_length(tt.body)         as body_chars,
       char_length(tt.home_excerpt) as excerpt_chars
from testimonial_translations tt
         join testimonials t on t.id = tt.testimonial_id
where tt.locale = 'fr'
  and t.author_username in ('mhg1', 'nate', 'Wight1984')
order by t.featured_rank desc nulls last;
