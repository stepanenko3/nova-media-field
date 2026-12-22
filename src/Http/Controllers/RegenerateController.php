<?php

namespace Stepanenko3\NovaMediaField\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\MediaLibrary\Conversions\FileManipulator;
use Throwable;

class RegenerateController
{
    public function __invoke(
        Request $request,
        FileManipulator $fileManipulator,
    ): JsonResponse {
        $media = config('media-library.media_model')::find($request->route('id'));

        if (!$media) {
            return response()->json(['success' => false, 'message' => __('Media not found')], 404);
        }

        try {
            $fileManipulator->createDerivedFiles($media);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['success' => false, 'message' => __('Something went wrong')], 500);
        }

        return response()->json(['success' => true]);
    }
}
