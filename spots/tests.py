from datetime import date
from urllib.parse import parse_qs, quote, urlsplit

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse

from .models import County, Favorite, Spot


class SiteTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_data", verbosity=0)
        cls.yunlin = County.objects.get(name="雲林縣")
        cls.user = User.objects.create_user("tester", password="Pass12345!x")

    def test_pages_load(self):
        spot = Spot.objects.first()
        for url in [
            reverse("spots:home"),
            reverse("spots:search"),
            reverse("spots:search") + "?flow=family",
            reverse("spots:search") + "?flow=senior",
            reverse("spots:results"),
            reverse("spots:detail", args=[spot.pk]),
            reverse("spots:detail", args=[spot.pk]) + "?tab=transport",
            reverse("spots:detail", args=[spot.pk]) + "?tab=friendly",
            reverse("accounts:login"),
            reverse("accounts:register"),
        ]:
            self.assertEqual(self.client.get(url).status_code, 200, url)

    def test_county_filter_only_returns_that_county(self):
        r = self.client.get(reverse("spots:results"), {"county": self.yunlin.pk})
        self.assertTrue(r.context["spots"])
        self.assertTrue(all(s.county_id == self.yunlin.pk for s in r.context["spots"]))
        self.assertIn(("地區", "雲林縣"), r.context["conditions"])

    def test_theme_navigation_targets_and_highlights_home_section(self):
        r = self.client.get(reverse("spots:home"))
        self.assertContains(r, 'href="/#themes" data-theme-nav')
        self.assertContains(r, 'id="themes"')

    def test_results_condition_actions_preserve_and_clear_filters(self):
        r = self.client.get(reverse("spots:results"), {"county": self.yunlin.pk, "theme": "family"})
        self.assertContains(r, f'href="/search/?county={self.yunlin.pk}&amp;theme=family"')
        self.assertContains(r, 'href="/spots/" data-track="清除全部篩選"')

    def test_detail_transport_links_and_maps_navigation(self):
        spot = Spot.objects.filter(transport__contains="https://www.railway.gov.tw/").first()
        self.assertIsNotNone(spot)
        r = self.client.get(reverse("spots:detail", args=[spot.pk]), {"tab": "transport"})
        self.assertContains(r, 'target="_blank" rel="noopener noreferrer"')
        self.assertContains(r, 'href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer"')
        self.assertContains(r, "在 Google Maps 開啟導航")
        self.assertContains(r, 'title="%s 地圖位置"' % spot.name)
        self.assertContains(r, 'href="https://taiwanstay.net.tw/"')
        self.assertContains(r, "maps.google.com/maps?q=")
        self.assertContains(r, quote(r.context["maps_query"], safe="/"))

    def test_results_quick_filter_chips_toggle_filters_and_keep_other_query(self):
        r = self.client.get(
            reverse("spots:results"),
            {"county": self.yunlin.pk, "theme": "family", "transit": "1", "walking": "mid", "q": "老街"},
        )
        transit_params = parse_qs(urlsplit(r.context["transit_toggle_url"]).query)
        walking_params = parse_qs(urlsplit(r.context["walking_toggle_url"]).query)
        self.assertNotIn("transit", transit_params)
        self.assertEqual(transit_params["walking"], ["mid"])
        self.assertEqual(walking_params["walking"], ["low"])
        self.assertEqual(walking_params["transit"], ["1"])
        self.assertEqual(walking_params["county"], [str(self.yunlin.pk)])
        self.assertContains(r, "🚆 大眾運輸可達")
        self.assertContains(r, "🚶 步行負擔輕鬆")
        active_walking = self.client.get(reverse("spots:results"), {"walking": "low"})
        self.assertNotIn("walking", parse_qs(urlsplit(active_walking.context["walking_toggle_url"]).query))

    def test_home_card_images_always_have_error_fallback(self):
        r = self.client.get(reverse("spots:home"))
        self.assertGreater(r.content.count(b'class="cover-img"'), 0)
        self.assertEqual(
            r.content.count(b'class="cover-img"'),
            r.content.count(b'onerror="this.onerror=null;this.src='),
        )

    def test_home_shows_eight_popular_spots_and_all_spots_link(self):
        r = self.client.get(reverse("spots:home"))
        self.assertEqual(len(r.context["popular"]), 8)
        self.assertEqual(r.context["total_spots"], 49)
        self.assertContains(r, 'data-track="首頁：查看更多景點"')
        self.assertContains(r, "查看更多景點（共 49 處）→")
        self.assertContains(r, 'href="/spots/" data-track="首頁：查看更多景點"')

    def test_county_name_keyword_shows_hint(self):
        # P5：輸入「雲林」當關鍵字，會出現跨縣市結果與改用地區篩選的提示
        r = self.client.get(reverse("spots:results"), {"q": "雲林"})
        self.assertEqual(r.context["county_hint"], self.yunlin)
        self.assertContains(r, "改為只看 雲林縣")
        self.assertContains(r, "臺中市 清水區")

    def test_theme_and_transit_filters(self):
        r = self.client.get(reverse("spots:results"), {"theme": "family", "transit": "1"})
        for s in r.context["spots"]:
            self.assertTrue(s.transit_friendly)
            self.assertIn("family", [t.slug for t in s.themes.all()])

    def test_walking_filter(self):
        r = self.client.get(reverse("spots:results"), {"walking": "low"})
        self.assertTrue(all(s.walking_level == "low" for s in r.context["spots"]))

    def test_my_trip_requires_login(self):
        r = self.client.get(reverse("spots:my_trip"))
        self.assertEqual(r.status_code, 302)
        self.assertIn(reverse("accounts:login"), r["Location"])

    def test_detail_differs_before_and_after_login(self):
        spot = Spot.objects.first()
        url = reverse("spots:detail", args=[spot.pk])
        self.assertContains(self.client.get(url), "登入後加入我的行程")
        self.client.login(username="tester", password="Pass12345!x")
        self.assertContains(self.client.get(url), "確認目的地，加入我的行程")

    def test_favorite_toggle_and_update(self):
        self.client.login(username="tester", password="Pass12345!x")
        spot = Spot.objects.first()
        self.client.post(reverse("spots:toggle_favorite", args=[spot.pk]))
        fav = Favorite.objects.get(user=self.user, spot=spot)
        self.client.post(reverse("spots:update_favorite", args=[fav.pk]), {"note": "早上出發", "planned_date": "2026-11-08"})
        fav.refresh_from_db()
        self.assertEqual(fav.note, "早上出發")
        self.assertContains(self.client.get(reverse("spots:my_trip")), spot.name)
        self.client.post(reverse("spots:toggle_favorite", args=[spot.pk]))
        self.assertFalse(Favorite.objects.filter(user=self.user, spot=spot).exists())

    def test_my_trip_has_copy_share_button_and_trip_fields(self):
        self.client.login(username="tester", password="Pass12345!x")
        spot = Spot.objects.first()
        Favorite.objects.create(user=self.user, spot=spot, note="早上出發", planned_date=date(2026, 11, 8))
        r = self.client.get(reverse("spots:my_trip"))
        self.assertContains(r, "複製行程清單（分享給夥伴）")
        self.assertContains(r, "出遊日程表")
        self.assertContains(r, 'id="tripCalendarPrevious"')
        self.assertContains(r, 'id="tripCalendarNext"')
        self.assertContains(r, 'id="tripCalendarToday"')
        self.assertContains(r, 'id="tripCalendarDetailPanel"')
        self.assertContains(r, "點擊日期檢視當日預計造訪景點與備註")
        self.assertContains(r, 'value="2026-11-08" data-trip-date')
        self.assertContains(r, "js/trip-calendar.js")
        self.assertContains(r, "data-trip-name")
        self.assertContains(r, "data-trip-location")
        self.assertContains(r, "data-trip-date")
        self.assertContains(r, "data-trip-note")
        self.assertContains(r, "js/trip-share.js")

    def test_my_trip_calendar_guides_user_without_planned_dates(self):
        self.client.login(username="tester", password="Pass12345!x")
        Favorite.objects.create(user=self.user, spot=Spot.objects.first())
        r = self.client.get(reverse("spots:my_trip"))
        self.assertContains(r, "目前尚未排定出遊日期，請在下方景點行程填寫預計出遊日。")

    def test_register_explains_minimal_information_and_password_fields(self):
        r = self.client.get(reverse("accounts:register"))
        self.assertContains(r, "免填真實姓名、電話或地址，只需帳號與密碼即可收藏行程。")
        self.assertContains(r, "密碼至少 8 個字元")
        self.assertContains(r, "請再次輸入相同密碼確認。")
        self.assertContains(r, 'class="password-toggle" data-target="id_password1"')
        self.assertContains(r, 'class="password-toggle" data-target="id_password2"')
        self.assertNotContains(r, "Enter the same password as before")

    def test_register(self):
        r = self.client.post(
            reverse("accounts:register"),
            {"username": "newbie", "email": "", "password1": "Travel!2026abc", "password2": "Travel!2026abc"},
        )
        self.assertEqual(r.status_code, 302)
        self.assertTrue(User.objects.filter(username="newbie").exists())

    def test_views_increment(self):
        spot = Spot.objects.first()
        before = spot.views
        self.client.get(reverse("spots:detail", args=[spot.pk]))
        spot.refresh_from_db()
        self.assertEqual(spot.views, before + 1)

    def test_seed_is_idempotent(self):
        n = Spot.objects.count()
        call_command("seed_data", verbosity=0)
        self.assertEqual(Spot.objects.count(), n)
        self.assertEqual(n, 49)

    def test_added_seed_spots_have_complete_data_and_commons_photos(self):
        from .management.commands.seed_data import PHOTO_MAP, SPOTS

        added_spots = SPOTS[-15:]
        self.assertEqual(len(added_spots), 15)
        for spot in added_spots:
            with self.subTest(spot=spot["name"]):
                self.assertTrue(spot["county"])
                self.assertTrue(spot["town"])
                self.assertTrue(spot["themes"])
                self.assertTrue(spot["summary"])
                self.assertTrue(spot["description"])
                self.assertIn("https://", spot["transport"])
                self.assertTrue(spot["friendly"])
                self.assertIn(spot["walking"], ("low", "mid", "high"))
                self.assertIsInstance(spot["transit"], bool)
                self.assertTrue(spot["url"])
                self.assertTrue(
                    PHOTO_MAP[spot["name"]].startswith(
                        "https://commons.wikimedia.org/wiki/Special:FilePath/"
                    )
                )
