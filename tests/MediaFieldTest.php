<?php

namespace Stepanenko3\NovaMediaField\Tests;

use Illuminate\Foundation\Auth\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Dimensions;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use Laravel\Nova\Fields\Text;
use Laravel\Nova\Http\Requests\NovaRequest;
use PHPUnit\Framework\Attributes\Test;
use Spatie\MediaLibrary\MediaCollections\Models\Media as MediaModel;
use Stepanenko3\NovaMediaField\Fields\Media;
use Stepanenko3\NovaMediaField\Tests\Fixtures\App\Post;

class MediaFieldTest extends TestCase
{
    #[Test]
    public function it_resolves_the_media_of_a_collection(): void
    {
        $post = Post::create();
        $post->addMedia(UploadedFile::fake()->image('a.jpg', 20, 10))->withCustomProperties(['alt' => 'A'])->toMediaCollection('images');

        $field = Media::make('Images', 'images');
        $field->resolve($post);
        $json = $field->jsonSerialize();

        $this->assertCount(1, $field->value);
        $this->assertSame('a.jpg', $field->value[0]['file_name']);
        $this->assertSame(['alt' => 'A'], $field->value[0]['custom_properties']);
        $this->assertStringEndsWith('/a.jpg', $field->value[0]['conversion']['original']);
        $this->assertTrue($json['multiple']);

        $avatar = Media::make('Avatar', 'avatar');
        $avatar->resolve($post);
        $this->assertFalse($avatar->jsonSerialize()['multiple'], '#69: singleFile() collections allow one file');
    }

    #[Test]
    public function a_model_without_media_gets_a_clear_error(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('HasMedia');

        Media::make('Images', 'images')->resolve(new User());
    }

    #[Test]
    public function it_uploads_files_with_custom_properties(): void
    {
        $post = Post::create();

        $field = Media::make('Images', 'images')
            ->customPropertiesFields([Text::make('Alt', 'alt')->rules(['max:10'])])
            ->singleMediaRules('image');

        $field->fill($this->request('create', [
            'images' => [
                'new1' => ['id' => 'new1', 'order' => 1, 'custom_properties' => ['alt' => 'First']],
                'new2' => ['id' => 'new2', 'order' => 2],
            ],
        ], [
            'images' => [
                'new1' => ['file' => UploadedFile::fake()->image('one.jpg')],
                'new2' => ['file' => UploadedFile::fake()->image('two.png')],
            ],
        ]), $post);

        $media = $post->fresh()->getMedia('images');
        $this->assertSame(['one.jpg', 'two.png'], $media->pluck('file_name')->all());
        $this->assertSame('First', $media[0]->getCustomProperty('alt'));
        Storage::disk('public')->assertExists($media[0]->getPathRelativeToRoot());
    }

    #[Test]
    public function it_validates_files_and_custom_properties(): void
    {
        $field = Media::make('Images', 'images')
            ->customPropertiesFields([Text::make('Alt', 'alt')->rules(['max:3'])])
            ->singleMediaRules('image');

        try {
            $field->fill($this->request('create', [
                'images' => ['n' => ['id' => 'n', 'custom_properties' => ['alt' => 'Too long']]],
            ], [
                'images' => ['n' => ['file' => UploadedFile::fake()->create('doc.pdf', 1, 'application/pdf')]],
            ]), Post::create());
            $this->fail('Expected a validation error');
        } catch (ValidationException $e) {
            $this->assertEqualsCanonicalizing(['images.n.file', 'images.n.custom_properties.alt'], array_keys($e->errors()));
        }
    }

    #[Test]
    public function deleting_removes_the_files_and_only_touches_this_collection(): void
    {
        $post = Post::create();
        $image = $post->addMedia(UploadedFile::fake()->image('a.jpg'))->toMediaCollection('images');
        $avatar = $post->addMedia(UploadedFile::fake()->image('me.jpg'))->toMediaCollection('avatar');
        $path = $image->getPathRelativeToRoot();

        Media::make('Images', 'images')->fill($this->request('update', [
            'images' => [
                $image->id => ['id' => (string) $image->id, 'delete' => 1],
                $avatar->id => ['id' => (string) $avatar->id, 'delete' => 1],
            ],
        ]), $post);

        $this->assertNull(MediaModel::find($image->id));
        Storage::disk('public')->assertMissing($path);
        $this->assertNotNull(MediaModel::find($avatar->id), 'media of another collection is not deleted');
    }

    #[Test]
    public function reordering_only_changes_media_of_this_model_and_collection(): void
    {
        $post = Post::create();
        $a = $post->addMedia(UploadedFile::fake()->image('a.jpg'))->toMediaCollection('images');
        $b = $post->addMedia(UploadedFile::fake()->image('b.jpg'))->toMediaCollection('images');
        $other = Post::create()->addMedia(UploadedFile::fake()->image('x.jpg'))->toMediaCollection('images');
        $otherOrder = $other->fresh()->order_column;

        Media::make('Images', 'images')->fill($this->request('update', [
            'images' => [
                $a->id => ['id' => (string) $a->id, 'order' => 2],
                $b->id => ['id' => (string) $b->id, 'order' => 1],
                $other->id => ['id' => (string) $other->id, 'order' => 5],
            ],
        ]), $post);

        $this->assertSame(['b.jpg', 'a.jpg'], $post->fresh()->getMedia('images')->pluck('file_name')->all());
        $this->assertSame($otherOrder, $other->fresh()->order_column, 'another model\'s media keeps its order');
    }

    #[Test]
    public function a_single_rule_object_is_one_rule(): void
    {
        $rule = new Dimensions(['max_width' => 10]);
        $field = Media::make('Images', 'images')->singleMediaRules($rule)->rules('required', 'array');

        $this->assertSame([$rule], (fn () => $this->singleMediaRules)->call($field));
        $this->assertSame(['required', 'array'], (fn () => $this->collectionMediaRules)->call($field));
    }

    private function request(string $editMode, array $data, array $files = []): NovaRequest
    {
        $request = NovaRequest::create('/nova-api/posts', 'POST', ['editMode' => $editMode, ...$data], [], $files);
        $request->setContainer($this->app)->setRedirector($this->app['redirect']);

        return $request;
    }
}
