import unittest
from unittest.mock import patch

import sonos


class SpotifyTest(unittest.TestCase):
    def setUp(self):
        self.artist = dict(uri="spotify:artist:" + "a" * 22, name="Beastie Boys")
        self.song = dict(uri="spotify:track:" + "b" * 22, name="No Sleep Till Brooklyn", artists=[self.artist])
        self.mix = dict(uri="spotify:playlist:" + "c" * 22, name="Beastie Boys Radio", owner={"id": "spotify"})
        self.room = dict(id="pool", host="pool.local", group="pool", online=True, members=["pool"])
        self.start = dict(action="start", room="pool", value=self.song["uri"], members=self.room["members"])
        self.enterContext(patch.object(sonos, "accounts", {"spotify": {}}))
        self.enterContext(patch.object(sonos, "autoplay", {}))
        self.enterContext(patch.object(sonos, "current_rooms", return_value={"pool": self.room}))
        self.enterContext(patch.object(sonos, "topology", return_value=self.room))
        self.thread = self.enterContext(patch.object(sonos.threading, "Thread"))
        self.spotify = self.enterContext(patch.object(sonos, "spotify_get"))
        self.speaker = self.enterContext(patch.object(sonos, "soap", side_effect=self.request))
        self.queue = ["existing", "another"]
        self.current = 1
        self.version = 7
        self.state = "PLAYING"

    def request(self, host, service, action, **args):
        self.assertEqual(host, self.room["host"])
        if action in ("AddURIToQueue", "AddURI"):
            first = len(self.queue) + 1
            if action == "AddURIToQueue":
                self.queue.append(args["EnqueuedURI"])
            else:
                self.assertEqual(args["UpdateID"], str(self.version))
                self.queue.extend([self.queue[-1], "spotify:track:" + "d" * 22, "spotify:track:" + "e" * 22])
            self.version += 1
            return dict(FirstTrackNumberEnqueued=str(first), NewQueueLength=str(len(self.queue)),
                        NumTracksAdded=str(len(self.queue) - first + 1), NewUpdateID=str(self.version))
        if action == "RemoveTrackRangeFromQueue":
            self.assertEqual(args["UpdateID"], str(self.version))
            self.queue.pop(args["StartingIndex"] - 1)
            self.version += 1
            return dict(NewUpdateID=str(self.version))
        if action == "Seek":
            self.current = int(args["Target"])
        if action == "Browse":
            uri = self.queue[args["StartingIndex"]]
            return dict(UpdateID=str(self.version), Result=f"<DIDL-Lite><item><res>{uri}</res></item></DIDL-Lite>")
        if action == "GetTransportInfo":
            return dict(CurrentTransportState=self.state)
        if action == "GetMediaInfo":
            return dict(CurrentURI="x-rincon-queue:pool#0", NrTracks=str(len(self.queue)))
        if action == "GetPositionInfo":
            return dict(Track=str(self.current), TrackURI=self.queue[self.current - 1])

    def run_radio(self):
        task = self.thread.call_args.kwargs
        task["target"](*task["args"])

    def test_artist_and_verified_radio_lead_search_and_start_separately(self):
        results = dict(artists={"items": [self.artist]}, tracks={"items": [self.song]})
        self.spotify.side_effect = [results, {"best_match": {"items": [self.mix]}}, results, OSError()]
        artist, mix, song = sonos.search("beastie boys")
        self.assertEqual((artist["artist"], mix["title"], song["id"]), ("Artist", "Beastie Boys Radio", self.song["uri"]))
        self.assertEqual(sonos.search("beastie boys"), [artist, song])
        sonos.command(dict(self.start, value=artist["id"]))
        self.assertIn("artistTopTracks%3a" + "a" * 22, self.queue[-1])
        sonos.command(dict(self.start, value=mix["id"], radio=mix["radio"]))
        self.assertIn("playlist%3a" + "c" * 22, self.queue[-1])
        self.assertEqual(self.thread.call_count, 2)

    def test_group_plays_selection_once_then_refills_at_end_without_restarting(self):
        self.room["members"].append("kitchen")
        sonos.current_rooms.return_value["kitchen"] = dict(group="pool", online=True)
        wrong = dict(self.mix, owner={"id": "listener"}, name="No Sleep Till Brooklyn Radio")
        song_mix = dict(self.mix, name=wrong["name"], images=[{"url": "https://example.org/radio/track/" + "b" * 22 + "/en"}])
        self.spotify.side_effect = [self.song, {"best_match": {"items": [song_mix]}},
                                    self.song, {"best_match": {"items": [wrong]}}, {"best_match": {"items": [self.mix]}}]
        sonos.command(self.start)
        self.assertEqual(self.current, 3)
        self.assertEqual(self.queue, ["existing", "another", self.song["uri"].replace(":", "%3a")])

        def advance(seconds):
            self.current += 1
            if len(self.queue) == 7:
                self.state = "STOPPED"

        with patch.object(sonos.time, "sleep", advance):
            self.run_radio()
        actions = [call.args[2] for call in self.speaker.call_args_list]
        self.assertEqual(actions.count("Play"), 1)
        self.assertEqual(actions.count("AddURI"), 2)
        self.assertEqual(len(self.queue), 7)
        self.assertEqual(self.queue[3], "spotify:track:" + "d" * 22)
        self.assertEqual(self.spotify.call_args.kwargs["q"], "Beastie Boys Radio")

    def test_external_stop_or_queue_edit_leaves_queue_alone(self):
        def lookup(path, **params):
            if path.startswith("tracks/"):
                return self.song
            if change == "stop":
                self.state = "STOPPED"
            return {"best_match": {"items": [self.mix]}}

        self.spotify.side_effect = lookup
        for change in ("edit", "stop"):
            with self.subTest(change=change):
                sonos.command(self.start)
                if change == "edit":
                    self.version += 1
                self.speaker.reset_mock()
                self.run_radio()
                self.assertTrue(all(c.args[2] == "Browse" or c.args[2].startswith("Get") for c in self.speaker.call_args_list))
                self.assertNotIn("pool", sonos.autoplay)
