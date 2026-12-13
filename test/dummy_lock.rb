require "fileutils"

# bin/test runs its suites side by side, and the dummy app is shared: a test that puts a file into it (eject_test's
# copy of a helper) would be loaded by any process that boots meanwhile. Whatever boots the dummy app takes the lock
# shared, for the boot alone (shared); a test that writes into the app holds it exclusively until it has cleaned up
# (exclusive, released by closing the file).
module DummyLock
  PATH = File.expand_path("dummy/tmp/boot.lock", __dir__)

  def self.shared = hold(File::LOCK_SH) { yield }

  def self.exclusive = open_locked(File::LOCK_EX)

  def self.hold(mode)
    lock = open_locked(mode)
    yield
  ensure
    lock&.close
  end

  def self.open_locked(mode)
    FileUtils.mkdir_p(File.dirname(PATH))
    File.open(PATH, File::CREAT | File::RDWR).tap { it.flock(mode) }
  end
  private_class_method :hold, :open_locked
end
