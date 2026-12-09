-- Osun Gist headlines now come from Google News RSS, cached with provider 'google-news'.
-- Nigeria and World headlines stay on GDELT.
alter table public.external_news_items drop constraint if exists external_news_items_provider_check;
alter table public.external_news_items
  add constraint external_news_items_provider_check check (provider in ('gdelt','google-news'));

alter table public.external_news_refreshes drop constraint if exists external_news_refreshes_provider_check;
alter table public.external_news_refreshes
  add constraint external_news_refreshes_provider_check check (provider in ('gdelt','google-news'));
