<?php

namespace Stepanenko3\NovaMediaField\Tests;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Laravel\Nova\Nova;
use Orchestra\Testbench\TestCase as Orchestra;
use Spatie\MediaLibrary\MediaLibraryServiceProvider;
use Stepanenko3\NovaMediaField\FieldServiceProvider;

abstract class TestCase extends Orchestra
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        // Laravel Nova is not installed in tests: tests/Fixtures/nova-stub stands in
        // for the few Nova classes this package uses.
        Nova::flush();

        parent::setUp();

        Storage::fake('public');
    }

    protected function getPackageProviders($app): array
    {
        return [MediaLibraryServiceProvider::class, FieldServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        $app['config']->set('app.key', 'base64:' . base64_encode(str_repeat('k', 32)));
        $app['config']->set('database.default', 'testing');
        $app['config']->set('media-library.disk_name', 'public');
        $app['config']->set('media-library.queue_conversions_by_default', false);

        // Nova's "nova:api" group is its api_middleware: nova, Authenticate, Authorize.
        $app['router']->middlewareGroup('nova:api', ['web', 'auth']);
    }

    protected function defineDatabaseMigrations(): void
    {
        (require __DIR__ . '/../vendor/spatie/laravel-medialibrary/database/migrations/create_media_table.php.stub')->up();

        Schema::create('posts', function (Blueprint $table): void {
            $table->id();
            $table->string('title')->nullable();
            $table->timestamps();
        });
    }
}
