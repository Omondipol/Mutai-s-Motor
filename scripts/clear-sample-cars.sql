-- Removes all 20 starter sample vehicles before adding real Mutai Motors stock.
-- Keeps admin_users, sessions, and any real cars you have already added.
DELETE FROM cars
WHERE slug IN (
  '2019-toyota-harrier-premium',
  '2018-toyota-land-cruiser-prado-tx',
  '2017-toyota-fielder-hybrid-g',
  '2016-toyota-corolla-axio-x',
  '2013-toyota-vitz-1-3f',
  '2014-toyota-probox-dx',
  '2020-toyota-hilux-double-cab-2-8',
  '2017-nissan-x-trail-20x',
  '2018-nissan-note-e-power',
  '2019-mazda-cx-5-touring',
  '2018-subaru-forester-xt-eyesight',
  '2016-honda-fit-hybrid-l',
  '2017-mitsubishi-outlander-24g',
  '2021-isuzu-d-max-double-cab-3-0',
  '2019-ford-ranger-wildtrak-3-2',
  '2017-suzuki-swift-xg',
  '2016-volkswagen-golf-1-4-tsi',
  '2018-toyota-noah-si-wxb',
  '2022-toyota-rav4-adventure-awd',
  '2015-mazda-demio-1-3-skyactiv'
);
