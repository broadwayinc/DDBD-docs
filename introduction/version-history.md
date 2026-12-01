# Version History

The newest version is at `https://cdn.broadwayinc.com/get/ddbd/latest`. `ddbd version` prints the one you run.
To upgrade, install the new version over the old one ([Operations](/admin/operations)) and restart:
`ddbd restart --data <folder>`.

## 0.4.6

2026-12-01

**A public query sent with a token is read as that user.** From 0.4.3 to 0.4.5 a
[public query](/database/access-levels#public-records-level-00) ignored any token it carried. Now only a query
without a token takes the public path. With a token the session is checked and kept alive, an ended session answers
`401`, and an [agent key](/users/agent-keys)'s limits apply again: a key limited to some collections no longer reads
other collections' public records. Queries without a token work as before, just as fast.

**Anonymous answers no longer say who wrote a record.** In the answer to a public query sent without a token, `ip`
is `null` and `agent` gives an agent key's name only, without its key id.

**A record is answered with the version its index entry belongs to.** The records of a query are now read at the
same moment as its index, so a record that moves out of a query's range while the query runs is not answered in it;
public queries also check that each record is still public.

**Writing records no longer slows down reading.** The cache of each caller's username and level is now cleared only
when a username or level changes, not every time a record is saved or deleted.

Reads are as fast as in 0.4.5 (measured side by side), and signed-in queries get the same answers, byte for byte.
Nothing in the data or the settings changed: 0.4.5 and 0.4.6 open each other's data folders.

## 0.4.5

2026-12-01

**Public records are answered sooner.** A `getRecords` query for
[public records](/database/access-levels#public-records-level-00) checks no access, so DDBD now writes each record
into the answer straight from how it is stored, reading its details in place instead of copying them first.

**Smaller, faster data files.** New data files use 16 KB blocks instead of 4 KB: finding a record searches an index
a quarter the size, and the files are about a quarter smaller. Files written by earlier versions are read as they
are and are rewritten over time as data changes; [`compact`](/admin/admin-shell#compact) rewrites them at once.

**New: `ddbd admin compact`** rewrites every table into one sorted run. Run it after a large import. The server keeps
answering while it runs.

Measured side by side on 1,000,000 records over the [socket](/api-reference/connection#the-socket-without-http):
reading records in place makes public queries about 5% faster than 0.4.4, 16 KB blocks make queries of 50 records 4
to 6% faster, and `compact` after a large load another 2 to 8%. The answers are the same as before, byte for byte.

Nothing in the data or the settings changed and DDBD uses no more memory: a data folder used by 0.4.4 opens as it is,
and 0.4.4 opens a data folder used or compacted by 0.4.5.

## 0.4.4

2026-12-01

**`getRecords` answers sooner.** Each answer is now written straight into one buffer: the field names as fixed
text, the record's data copied as it was stored instead of being read again, and nothing copied twice. The records
are also read from storage in the order storage keeps them. Measured against 0.4.3 on the same 1,000,000 records,
over the [socket](/api-reference/connection#the-socket-without-http), with 50 and 500 records per query: 7 to 18%
faster per case, about 15% over all of them. The answers are the same as before, byte for byte.

Nothing in the data or the settings changed, and DDBD uses no more memory: a data folder used by 0.4.3 opens as it
is, and 0.4.3 opens a data folder used by 0.4.4.

## 0.4.3

2026-11-30

**Public records can be read without signing in.** A `getRecords` query whose `collection` names level `"00"`
(`{"name": ..., "access_level": "00"}`) now needs no token, over HTTP and on the socket, and it skips the session and
the per-record access check, so it is also the fastest way to read public data. It answers only the collection's
level-`00` records, never private or subscription records; every other request still needs an account.
**Level `00` records are now public:** anyone who can reach the server can read them with such a query. Move records
that only users of the database may read to level `01` or higher, or make them private, before upgrading. See
[Public records](/database/access-levels#public-records-level-00).

**Requests are faster.** Every request used to read its caller's user record from disk to learn their username
and access level. DDBD now keeps those two for the users who made requests since the last change to any user, and
forgets all of them as soon as one user changes, so a new level, a deleted user or a revoked agent key still takes
effect on the very next request. Only the user id, username and level are kept in memory, never password hashes.
Reading records, writing answers and handling requests on the [socket](/api-reference/connection#the-socket-without-http)
also do less copying. The answers are the same as before, byte for byte.

Nothing in the data or the settings changed: a data folder used by 0.4.2 opens as it is, and 0.4.2 opens a data
folder used by 0.4.3 (where level `00` records again need an account).

## 0.4.2

2026-11-30

**An app server can reach DDBD without HTTP.** The new socket is the user API over a plain TCP connection, the way an
app server holds a connection to PostgreSQL or MongoDB: one connection is one signed-in user or agent key, each
request is one line of JSON (`{"method": ..., "body": ...}`) and each answer is one line of JSON, the same JSON the
HTTP API answers with. It serves the same methods with the same access checks, but not `listen`, the Web Admin's
methods or admin commands. It is off until the `socket_port` setting names a port, and it listens on `127.0.0.1` by
default (`socket_bind`), because it speaks plain TCP. No library is needed: the standard library of Node.js or Python,
or `nc`, is enough. See [The socket (without HTTP)](/api-reference/connection#the-socket-without-http).

A data folder used by 0.4.1 opens as it is. 0.4.1 can open a data folder used by 0.4.2: it ignores `socket_port` and
`socket_bind`, and saving settings from its Web Admin removes them from `ddbd.toml`.

## 0.4.1

2026-11-30

**Fetching records is about twice as fast.** `getRecords` now writes each record straight into the answer instead
of building it in memory, copying it and converting it to text afterwards, and it reads the records of a page in one
batch. The answers are the same as before, byte for byte.

**Pages from other sites can call DDBD from the browser.** The new `cors_origins` setting lists the sites whose
pages may call the API directly, such as `["https://app.example.com"]`. For those sites DDBD answers the browser's
preflight and adds the headers that let the page read its answers. The setting is empty by default, so nothing changes
until you set it, and the Web Admin's own methods never answer another site. Set it in `ddbd.toml` or on the
**Browsers** card of the Web Admin's Settings page, where it applies at once. See
[Calling from a browser](/api-reference/connection#calling-from-a-browser).

**Smaller changes.** Queries find the access levels a collection uses in memory instead of reading them from disk,
and saving a record writes a level mark only the first time its collection uses that level. Log lines are written by
a background thread, so a request never waits for its log line; a normal stop writes every line, but a crash may lose
the lines of its last moments.

A data folder used by 0.4.0 opens as it is. 0.4.0 can open a data folder used by 0.4.1: it ignores `cors_origins`, and
saving settings from its Web Admin removes the setting from `ddbd.toml`.

## 0.4.0

2026-11-25

**The referenced record's uploader can edit the records that point to it.** A record posted with
`source: { can_modify_referencing_records: true }` lets its uploader change the `data`, `tags` and `index` of other
users' records that point to it, and unlink them (`reference: null`), with an ordinary `postRecord` update. Nothing
else of those records can change: collection, level, subscription settings, unique id, read-only flag, source rules
and notification must stay as stored. Private records, read-only records and records above the editor's level are
refused. The setting can be turned on only when the record is created (or by the admin), so whoever points to it can
see it; it can be turned off at any time. See
[Updating Records](/database/update#the-referenced-record-s-uploader) and
[Editing referencing records](/database/referencing#editing-referencing-records).

**New record field `updated_by`.** It names who made the last change when that was not the uploader: the user id of
the referenced record's uploader, or `"admin"`. It is `null` otherwise, and the uploader's next save clears it. Such a
change keeps the record's `ip` and `agent`. Records saved by older versions read `updated_by: null`; exports carry it.

**A record leaves the feed of a record it no longer points to.** With `feed_referencing_records`, a record pointing to
yours shows in your [feed](/database/subscription). Once its reference is removed or moved to another record, it no
longer shows there (unless you subscribe to its uploader and it was posted to the feed).

A data folder used by 0.3.3 opens as it is. Older versions can open a data folder written by 0.4.0, but they do not
know the new setting or field, and a record they save loses both.

## 0.3.3

2026-11-16

**Removing a grant now cancels the user's private access keys.** A user who asked for a
[private access key](/database/access-levels#private-access-keys) while they were granted a private record could
keep opening that record by its id, with the key, until the key expired (1 hour by default), even after the grant
was removed and after signing in again. Now `removePrivateRecordAccess` cancels every key the removed user holds,
including keys they got through `reference_id`. They can ask again for keys to records they can still read. Keys of
users who were never removed keep working, and a data folder used by 0.3.2 opens as it is.

## 0.3.2

2026-11-13

**Web Admin: the selected tab is ringed.** The chosen tab of every tab strip, such as **Form** and **JSON** on
the Query page, now has an outline around it, so it reads as selected at a glance. Nothing else changes; a
data folder used by 0.3.1 opens as it is.

## 0.3.1

2026-11-13

**The default data folder is `~/ddbd-data`.** Without `--data` (and without `DDBD_DATA`), every command uses
`ddbd-data` in your home folder, on Linux and macOS alike, whatever folder it is run in. It used to be
`./ddbd-data` in the current folder, so running `ddbd` from another folder found no database, or made a new one there.
See [The data folder](/admin/command-line#the-data-folder).

- A data folder made with the old default keeps working: give its path with `--data`, set `DDBD_DATA`, or move it
  to `~/ddbd-data` while the server is stopped.
- Services that pass `--data` (systemd units, `brew services`) are not affected.

**Durations must be above zero on the command line too.** `ddbd start --notify-keep 0` (or `--private-key-ttl 0`)
is refused, as the Web Admin's Settings page already refused it. See [Durations](/admin/command-line#durations).

**Admin shell catalog commands fixed.** `tags`, `indexes`, and `collections` or `uniques` with a condition (such as
`collections >= prod`) answered `INVALID_REQUEST: Unknown key "collection"`. They now work, and `indexes` takes
`--desc` as in the User Shell.

**Install with `sudo`.** The install command is now `curl -fsSL https://cdn.broadwayinc.com/get/ddbd/v1 | sudo sh`,
which installs `ddbd` in `/usr/local/bin` for every user of the machine.

**Clearer documentation** for the [Command Line](/admin/command-line), the [Admin Shell](/admin/admin-shell) and
the [User Shell](/admin/user-shell): every command has its own table of options with their types, and examples;
[Typing values](/admin/user-shell#typing-values) explains values, indexes and conditions in one place; and the docs
font no longer joins `>=`, `<=` and `=>` into single symbols.

## 0.3.0

2026-11-13

**Reference reads follow one rule.** The user who uploaded a record, and the users it was shared with
([`grantPrivateRecordAccess`](/api-reference/database#grantprivaterecordaccess)), read every record that points to
it. Anyone else reads the levels up to their own, and no private records. See
[Access Rules](/database/access-rules#reading-by-reference-one-rule).

- With access to the referenced record, a `reference` read returns every level the collection uses and every `"**"`
  record pointing to it, and `collection.subscription` lists the uploader's subscription records without a
  subscription. Before, it stopped at your own level.
- Without access, a `reference` read returns the levels up to your own and **no** `"**"` records, not even your
  own (read those by `record_id`, or among your own `"**"` records without a reference). Asking for `"**"` or a
  level above yours together with a `reference` is refused with `NO_ACCESS`.
- A subscription record that points to a record you uploaded or were granted is readable without a subscription.

**`$user_id` with a `reference` keeps the reference.** `getRecords` with a record `reference` and the `$user_id`
index used to drop the reference and list every record of the user in the collection. It now lists that user's
records pointing to the target, by the rule above (the user themself always gets all of theirs). See
[One user's records that point to a record](/database/access-rules#one-user-s-records-that-point-to-a-record).

**New page:** [Access Rules](/database/access-rules), every read rule with worked examples.

::: warning Upgrading from 0.2.0
The first start of 0.3.0 on an existing data folder rewrites one internal key of every record that points to another
record (it now holds the collection, level and subscription of the pointing record). This runs once, before the
server answers requests, and takes about as long as reading every record once; nothing else changes on
disk. Starting 0.2.0 again on a folder 0.3.0 has opened is not supported.
:::

## 0.2.0

DADABADA is now **DDBD**: the program `ddbd`, the settings file `ddbd.toml`, the environment variable `DDBD_DATA`,
the default data folder `./ddbd-data`, and releases from `https://cdn.broadwayinc.com/get/ddbd`. See
[Moving from DADABADA](/admin/operations) in Operations.

## 0.1.x

Released as DADABADA. 0.1.5 added builds for macOS.
